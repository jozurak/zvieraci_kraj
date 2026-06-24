let currentState = null;
let timeLeft = 0;
let autoscrollInterval = null;

const turnListEl = document.getElementById('turn-list');
const currentTeamNameEl = document.getElementById('current-team-name');
const currentTokensEl = document.getElementById('current-tokens');
const currentStationsTextEl = document.getElementById('current-stations-text');
const nextTeamNameEl = document.getElementById('next-team-name');
const nextTokensEl = document.getElementById('next-tokens');

const autoscrollCheckbox = document.getElementById('autoscroll-checkbox');
const autoscrollTimeInput = document.getElementById('autoscroll-time');
const timerDisplayEl = document.getElementById('timer-display');

let isOverallView = false;
const toggleViewBtn = document.getElementById('toggle-view-btn');
const singleViewContainer = document.getElementById('single-view-container');
const overallViewContainer = document.getElementById('overall-view-container');
const overallGridEl = document.getElementById('overall-grid');

if (toggleViewBtn) {
    toggleViewBtn.addEventListener('click', () => {
        isOverallView = !isOverallView;
        if (isOverallView) {
            singleViewContainer.style.display = 'none';
            overallViewContainer.style.display = 'block';
            toggleViewBtn.textContent = 'Prepnúť na Detail';
        } else {
            singleViewContainer.style.display = 'flex';
            overallViewContainer.style.display = 'none';
            toggleViewBtn.textContent = 'Prepnúť na Prehľad';
        }
        if (currentState) {
            renderMainScreen(); // Re-render to ensure styles apply correctly
        }
    });
}

// Web Audio API for beep
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playBeep() {
    try {
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(e => console.warn(e));
        }
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
        
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
        console.warn("Audio failed to play", e);
    }
}

// Listen to Firebase
const stateRef = window.db.ref('state');
stateRef.on('value', (snapshot) => {
    currentState = snapshot.val();
    if (!currentState || !currentState.turnOrder) return;
    render();
});

function render() {
    renderSidebar();
    renderMainScreen();
}

function renderSidebar() {
    turnListEl.innerHTML = '';
    const order = currentState.turnOrder;
    const currentIndex = currentState.currentTurnIndex;
    
    order.forEach((teamId, index) => {
        const team = currentState.teams[teamId];
        const li = document.createElement('li');
        li.className = `turn-item ${index === currentIndex ? 'active' : ''}`;
        li.style.borderLeftColor = team.cssColor;
        
        const nameSpan = document.createElement('span');
        nameSpan.textContent = team.name;
        nameSpan.style.color = index === currentIndex ? team.cssColor : 'inherit';
        
        // Reorder controls
        const controlsDiv = document.createElement('div');
        controlsDiv.className = 'turn-controls';
        
        const upBtn = document.createElement('button');
        upBtn.innerHTML = '&#9650;';
        upBtn.onclick = () => moveTeam(index, -1);
        
        const downBtn = document.createElement('button');
        downBtn.innerHTML = '&#9660;';
        downBtn.onclick = () => moveTeam(index, 1);
        
        controlsDiv.appendChild(upBtn);
        controlsDiv.appendChild(downBtn);
        
        li.appendChild(nameSpan);
        li.appendChild(controlsDiv);
        turnListEl.appendChild(li);
    });
}

function moveTeam(index, direction) {
    window.db.ref('state').transaction((state) => {
        if (state && state.turnOrder) {
            const order = state.turnOrder;
            const newIndex = index + direction;
            
            if (newIndex >= 0 && newIndex < order.length) {
                // Swap
                [order[index], order[newIndex]] = [order[newIndex], order[index]];
                
                // If we moved the current turn team, keep the focus on them
                if (state.currentTurnIndex === index) {
                    state.currentTurnIndex = newIndex;
                } else if (state.currentTurnIndex === newIndex) {
                    state.currentTurnIndex = index;
                }
            }
        }
        return state;
    });
}

function getTokensForPositions(positions) {
    let tokens = [];
    let riekaCount = 0;
    
    positions.forEach(pos => {
        if (pos === 0) { // Rieka
            riekaCount++;
            if (riekaCount === 1) { // Only add first Rieka token
                tokens.push(0);
            }
        } else {
            tokens.push(pos);
        }
    });
    
    // Sort tokens by station id for consistency
    tokens.sort((a,b) => a - b);
    return tokens;
}

function renderTokens(container, tokensArray) {
    container.innerHTML = '';
    tokensArray.forEach(tokenId => {
        const station = window.STATIONS[tokenId];
        const tokenDiv = document.createElement('div');
        tokenDiv.className = 'token';
        tokenDiv.style.backgroundColor = station.cssColor;
        tokenDiv.title = station.name;
        container.appendChild(tokenDiv);
    });
}

function renderMainScreen() {
    renderSingleView();
    renderOverallView();
}

function renderSingleView() {
    const currentIndex = currentState.currentTurnIndex;
    const order = currentState.turnOrder;
    
    const currentTeamId = order[currentIndex];
    const currentTeam = currentState.teams[currentTeamId];
    
    const nextIndex = (currentIndex + 1) % order.length;
    const nextTeamId = order[nextIndex];
    const nextTeam = currentState.teams[nextTeamId];
    
    // Current Team
    currentTeamNameEl.innerHTML = `${currentTeam.name} <br><span style="font-size: 1.5rem; opacity: 0.8;">(${currentTeam.color})</span>`;
    currentTeamNameEl.style.color = currentTeam.cssColor;
    
    // Background glow
    if (!isOverallView) {
        document.querySelector('.main-screen').style.background = `radial-gradient(circle at center, ${currentTeam.cssColor}11 0%, transparent 70%)`;
    } else {
        document.querySelector('.main-screen').style.background = 'none';
    }
    
    const currentTokens = getTokensForPositions(currentTeam.positions);
    renderTokens(currentTokensEl, currentTokens);
    
    // Text description of stations
    const stationNames = currentTeam.positions.map(p => window.STATIONS[p].name);
    currentStationsTextEl.innerHTML = `Aktuálne stanoviská:<br> <div style="display: flex; justify-content: center; gap: 1rem; margin-top: 1rem;">
        ${stationNames.map((name, i) => `<span style="background: rgba(255,255,255,0.1); padding: 0.5rem 1rem; border-radius: 8px; border: 1px solid ${window.STATIONS[currentTeam.positions[i]].cssColor}">${name}</span>`).join('')}
    </div>`;
    
    // Next Team
    nextTeamNameEl.innerHTML = `${nextTeam.name} <span style="font-size: 1rem; opacity: 0.8;">(${nextTeam.color})</span>`;
    nextTeamNameEl.style.color = nextTeam.cssColor;
    
    const nextTokens = getTokensForPositions(nextTeam.positions);
    renderTokens(nextTokensEl, nextTokens);
}

function renderOverallView() {
    if (!overallGridEl) return;
    overallGridEl.innerHTML = '';
    const order = currentState.turnOrder;
    const currentIndex = currentState.currentTurnIndex;
    
    order.forEach((teamId, index) => {
        const team = currentState.teams[teamId];
        const isActive = (index === currentIndex);
        
        const box = document.createElement('div');
        box.className = `overall-team-box ${isActive ? 'active' : ''}`;
        box.style.borderColor = isActive ? team.cssColor : 'rgba(255, 255, 255, 0.1)';
        if (isActive) {
            box.style.boxShadow = `0 10px 40px ${team.cssColor}44`;
            box.style.background = `radial-gradient(circle at center, ${team.cssColor}22 0%, rgba(255,255,255,0.05) 100%)`;
        }
        
        // Name
        const nameDiv = document.createElement('div');
        nameDiv.className = 'overall-team-name';
        nameDiv.innerHTML = `${team.name} <span style="font-size: 1rem; opacity: 0.8;">(${team.color})</span>`;
        nameDiv.style.color = team.cssColor;
        
        // Tokens
        const tokensContainer = document.createElement('div');
        tokensContainer.className = 'overall-tokens';
        const tokens = getTokensForPositions(team.positions);
        tokens.forEach(tokenId => {
            const station = window.STATIONS[tokenId];
            const tokenDiv = document.createElement('div');
            tokenDiv.className = 'overall-token';
            tokenDiv.style.backgroundColor = station.cssColor;
            tokenDiv.title = station.name;
            tokensContainer.appendChild(tokenDiv);
        });
        
        // Stations text
        const stationsDiv = document.createElement('div');
        stationsDiv.className = 'overall-stations';
        const stationNames = team.positions.map(p => window.STATIONS[p].name);
        stationsDiv.innerHTML = stationNames.map((name, i) => 
            `<span class="overall-station-badge" style="border: 1px solid ${window.STATIONS[team.positions[i]].cssColor}">${name}</span>`
        ).join('');
        
        box.appendChild(nameDiv);
        box.appendChild(tokensContainer);
        box.appendChild(stationsDiv);
        
        overallGridEl.appendChild(box);
    });
}

// Turn controls
function nextTurn() {
    window.db.ref('state').transaction((state) => {
        if (state && state.turnOrder) {
            state.currentTurnIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
        }
        return state;
    }).then(() => resetTimer());
}

function prevTurn() {
    window.db.ref('state').transaction((state) => {
        if (state && state.turnOrder) {
            state.currentTurnIndex = (state.currentTurnIndex - 1 + state.turnOrder.length) % state.turnOrder.length;
        }
        return state;
    }).then(() => resetTimer());
}

// Hotkeys
window.addEventListener('keydown', (e) => {
    // Only trigger if not typing in an input
    if (e.target.tagName === 'INPUT') return;
    
    if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) {
            prevTurn();
        } else {
            nextTurn();
        }
    }
});

// Autoscroll logic
function resetTimer() {
    if (autoscrollCheckbox.checked) {
        timeLeft = parseInt(autoscrollTimeInput.value) || 30;
        updateTimerDisplay();
    }
}

function updateTimerDisplay() {
    if (autoscrollCheckbox.checked) {
        timerDisplayEl.textContent = `${timeLeft}s`;
    } else {
        timerDisplayEl.textContent = '';
    }
}

setInterval(() => {
    if (autoscrollCheckbox.checked && currentState) {
        timeLeft--;
        if (timeLeft <= 0) {
            playBeep();
            nextTurn();
        } else {
            updateTimerDisplay();
        }
    }
}, 1000);

autoscrollCheckbox.addEventListener('change', () => {
    if (autoscrollCheckbox.checked) {
        // Must resume AudioContext on user interaction
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        resetTimer();
    } else {
        updateTimerDisplay();
    }
});

autoscrollTimeInput.addEventListener('change', resetTimer);
