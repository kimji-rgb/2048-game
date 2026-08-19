document.addEventListener('DOMContentLoaded', () => {
    const tileContainer = document.getElementById('tile-container');
    const scoreElement = document.getElementById('score');
    const bestScoreElement = document.getElementById('best-score');
    const scoreAdditionElement = document.getElementById('score-addition');
    const gameMessage = document.getElementById('game-message');
    const gameMessageText = gameMessage.querySelector('p');
    
    const newGameBtn = document.getElementById('new-game-btn');
    const undoBtn = document.getElementById('undo-btn');
    const retryBtn = document.querySelector('.retry-button');
    const keepPlayingBtn = document.querySelector('.keep-playing-button');
    const themeToggle = document.getElementById('theme-toggle');
    
    // 다크모드 설정
    const savedTheme = localStorage.getItem('2048Theme') || 'light';
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        themeToggle.checked = true;
    }
    
    themeToggle.addEventListener('change', (e) => {
        if (e.target.checked) {
            document.body.setAttribute('data-theme', 'dark');
            localStorage.setItem('2048Theme', 'dark');
        } else {
            document.body.removeAttribute('data-theme');
            localStorage.setItem('2048Theme', 'light');
        }
    });
    
    let grid = [];
    let history = [];
    let score = 0;
    let bestScore = localStorage.getItem('2048BestScore') || 0;
    bestScoreElement.textContent = bestScore;
    
    let won = false;
    let over = false;
    let keepPlaying = false;
    
    // 터치 스와이프를 위한 변수
    let touchStartX = 0;
    let touchStartY = 0;
    
    initGame();
    
    function initGame() {
        grid = Array(4).fill(null).map(() => Array(4).fill(null));
        history = [];
        score = 0;
        updateScore(0);
        won = false;
        over = false;
        keepPlaying = false;
        
        gameMessage.classList.remove('active', 'game-over', 'game-won');
        tileContainer.innerHTML = ''; // 모든 타일 요소 삭제
        
        // 시작할 때 무작위 타일 2개 생성
        addRandomTile();
        addRandomTile();
        
        setupInput();
    }
    
    function addRandomTile() {
        const emptyCells = getEmptyCells();
        if (emptyCells.length === 0) return;
        
        const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        const value = Math.random() < 0.9 ? 2 : 4; // 90% 확률로 2, 10% 확률로 4
        
        const tile = {
            r: randomCell.r,
            c: randomCell.c,
            value: value,
            element: createTileElement(randomCell.r, randomCell.c, value, true)
        };
        
        grid[randomCell.r][randomCell.c] = tile;
    }
    
    function getEmptyCells() {
        const cells = [];
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (grid[r][c] === null) {
                    cells.push({r, c});
                }
            }
        }
        return cells;
    }
    
    function createTileElement(r, c, value, isNew = false, isMerged = false) {
        const wrapper = document.createElement('div');
        wrapper.className = `tile tile-position-${r}-${c} tile-${value > 2048 ? 'super' : value}`;
        if (isNew) wrapper.classList.add('tile-new');
        if (isMerged) wrapper.classList.add('tile-merged');
        
        const inner = document.createElement('div');
        inner.className = 'tile-inner';
        inner.textContent = value;
        
        wrapper.appendChild(inner);
        tileContainer.appendChild(wrapper);
        return wrapper;
    }
    
    function setupInput() {
        document.removeEventListener('keydown', handleKeyDown);
        document.addEventListener('keydown', handleKeyDown);
        
        const gameBoard = document.querySelector('.game-board');
        gameBoard.removeEventListener('touchstart', handleTouchStart);
        gameBoard.removeEventListener('touchend', handleTouchEnd);
        gameBoard.removeEventListener('touchmove', handleTouchMove);
        
        gameBoard.addEventListener('touchstart', handleTouchStart, {passive: false});
        gameBoard.addEventListener('touchmove', handleTouchMove, {passive: false});
        gameBoard.addEventListener('touchend', handleTouchEnd);
    }
    
    function handleKeyDown(e) {
        if (over || (won && !keepPlaying)) return;
        
        let moved = false;
        switch (e.key) {
            case 'ArrowUp':
                e.preventDefault();
                moved = moveUp();
                break;
            case 'ArrowDown':
                e.preventDefault();
                moved = moveDown();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                moved = moveLeft();
                break;
            case 'ArrowRight':
                e.preventDefault();
                moved = moveRight();
                break;
        }
        
        if (moved) {
            afterMove();
        }
    }
    
    function handleTouchStart(e) {
        if (e.touches.length > 1) return; // 다중 터치 무시
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        if (e.cancelable) e.preventDefault(); // 기본 스크롤 방지
    }
    
    function handleTouchMove(e) {
        if (e.cancelable) e.preventDefault();
    }
    
    function handleTouchEnd(e) {
        if (over || (won && !keepPlaying)) return;
        if (e.changedTouches.length === 0) return;
        
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        
        const dx = touchEndX - touchStartX;
        const dy = touchEndY - touchStartY;
        
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        
        // 스와이프 임계값(30px) 설정
        if (Math.max(absDx, absDy) > 30) {
            let moved = false;
            if (absDx > absDy) {
                // 가로 이동
                if (dx > 0) moved = moveRight();
                else moved = moveLeft();
            } else {
                // 세로 이동
                if (dy > 0) moved = moveDown();
                else moved = moveUp();
            }
            
            if (moved) afterMove();
        }
    }
    
    function moveLeft() { return move(true, true); }
    function moveRight() { return move(true, false); }
    function moveUp() { return move(false, true); }
    function moveDown() { return move(false, false); }
    
    function move(isHorizontal, isDecreasing) {
        let moved = false;
        let scoreAddition = 0;
        
        // 이동 전 상태 저장 (Undo 기능용)
        const stateBefore = {
            grid: grid.map(row => row.map(cell => cell ? { value: cell.value } : null)),
            score: score
        };
        
        // 이전 병합 정보 초기화
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (grid[r][c]) {
                    grid[r][c].mergedFrom = null;
                }
            }
        }
        
        for (let i = 0; i < 4; i++) {
            let line = [];
            // 방향에 따라 한 줄씩 가져오기
            for (let j = 0; j < 4; j++) {
                let r = isHorizontal ? i : (isDecreasing ? j : 3 - j);
                let c = isHorizontal ? (isDecreasing ? j : 3 - j) : i;
                if (grid[r][c]) {
                    line.push(grid[r][c]);
                }
            }
            
            let newLine = [];
            // 인접한 같은 숫자 병합
            for (let k = 0; k < line.length; k++) {
                if (k < line.length - 1 && line[k].value === line[k+1].value) {
                    const newValue = line[k].value * 2;
                    scoreAddition += newValue;
                    
                    if (newValue === 2048) won = true;
                    
                    const mergedTile = {
                        value: newValue,
                        mergedFrom: [line[k], line[k+1]]
                    };
                    newLine.push(mergedTile);
                    k++;
                    moved = true;
                } else {
                    newLine.push(line[k]);
                }
            }
            
            // 남은 빈칸 채우기
            while (newLine.length < 4) {
                newLine.push(null);
            }
            
            // 다시 그리드에 할당하고 위치 변경 감지
            for (let j = 0; j < 4; j++) {
                let r = isHorizontal ? i : (isDecreasing ? j : 3 - j);
                let c = isHorizontal ? (isDecreasing ? j : 3 - j) : i;
                const newTile = newLine[j];
                
                if (grid[r][c] !== newTile) {
                    moved = true;
                    
                    if (newTile) {
                        newTile.r = r;
                        newTile.c = c;
                    }
                    
                    grid[r][c] = newTile;
                }
            }
        }
        
        if (moved) {
            history.push(stateBefore);
            updateDOM();
            if (scoreAddition > 0) {
                updateScore(scoreAddition);
            }
        }
        
        return moved;
    }
    
    function updateDOM() {
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                const tile = grid[r][c];
                if (tile) {
                    if (tile.mergedFrom) {
                        // 이전 타일들을 새 위치로 이동 (애니메이션을 위해)
                        const old1 = tile.mergedFrom[0];
                        const old2 = tile.mergedFrom[1];
                        
                        old1.element.className = `tile tile-position-${r}-${c} tile-${old1.value > 2048 ? 'super' : old1.value}`;
                        old2.element.className = `tile tile-position-${r}-${c} tile-${old2.value > 2048 ? 'super' : old2.value}`;
                        
                        // 새로운 합쳐진 타일 생성 (잠시 후 등장)
                        tile.element = createTileElement(r, c, tile.value, false, true);
                        
                        // 트랜지션 완료 후 이전 타일 DOM 삭제
                        setTimeout(() => {
                            if (old1.element && old1.element.parentNode) old1.element.parentNode.removeChild(old1.element);
                            if (old2.element && old2.element.parentNode) old2.element.parentNode.removeChild(old2.element);
                        }, 100);
                        
                    } else if (tile.element) {
                        // 단순 위치 이동
                        tile.element.className = `tile tile-position-${r}-${c} tile-${tile.value > 2048 ? 'super' : tile.value}`;
                    }
                }
            }
        }
    }
    
    function afterMove() {
        // 타일 이동 애니메이션이 어느 정도 끝난 후 새 타일 추가 및 게임 오버 체크
        setTimeout(() => {
            addRandomTile();
            
            if (won && !keepPlaying) {
                showWon();
            } else if (isGameOver()) {
                showGameOver();
            }
        }, 150);
    }
    
    function isGameOver() {
        // 빈칸이 있으면 계속 가능
        if (getEmptyCells().length > 0) return false;
        
        // 인접한 같은 숫자가 있는지 검사
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                const val = grid[r][c].value;
                if (r < 3 && grid[r+1][c].value === val) return false;
                if (c < 3 && grid[r][c+1].value === val) return false;
            }
        }
        return true;
    }
    
    function updateScore(addition) {
        score += addition;
        scoreElement.textContent = score;
        
        if (addition > 0) {
            scoreAdditionElement.textContent = `+${addition}`;
            scoreAdditionElement.classList.remove('active');
            // 애니메이션 재시작을 위한 리플로우 유도
            void scoreAdditionElement.offsetWidth;
            scoreAdditionElement.classList.add('active');
        }
        
        if (score > bestScore) {
            bestScore = score;
            bestScoreElement.textContent = bestScore;
            localStorage.setItem('2048BestScore', bestScore);
        }
    }
    
    function showGameOver() {
        over = true;
        gameMessageText.textContent = 'Game Over!';
        gameMessage.className = 'game-message active game-over';
    }
    
    function showWon() {
        gameMessageText.textContent = 'You Win!';
        gameMessage.className = 'game-message active game-won';
    }
    
    function undo() {
        if (history.length === 0 || over) return;
        if (won && !keepPlaying) return;
        
        const previousState = history.pop();
        
        tileContainer.innerHTML = '';
        
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                const prevCell = previousState.grid[r][c];
                if (prevCell) {
                    grid[r][c] = {
                        r: r,
                        c: c,
                        value: prevCell.value,
                        element: createTileElement(r, c, prevCell.value)
                    };
                } else {
                    grid[r][c] = null;
                }
            }
        }
        
        score = previousState.score;
        scoreElement.textContent = score;
    }
    
    newGameBtn.addEventListener('click', initGame);
    undoBtn.addEventListener('click', undo);
    retryBtn.addEventListener('click', initGame);
    keepPlayingBtn.addEventListener('click', () => {
        keepPlaying = true;
        gameMessage.classList.remove('active');
    });
});
