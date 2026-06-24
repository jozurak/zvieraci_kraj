const gridEl = document.getElementById('counter-grid');
const overviewEl = document.getElementById('score-overview');
const undoStatusEl = document.getElementById('undo-status');

let currentState = null;
const undoStack = [];
const MAX_UNDO = 5;

// Refs
const stateRef = window.db.ref('state');

// Listen to Firebase
stateRef.on('value', (snapshot) => {
    currentState = snapshot.val();
    if (!currentState || !currentState.turnOrder) return;
    
    // Check if score is initialized for all teams
    let needsUpdate = false;
    const updates = {};
    Object.keys(currentState.teams).forEach(teamId => {
        if (typeof currentState.teams[teamId].score === 'undefined') {
            updates[`state/teams/${teamId}/score`] = 0;
            needsUpdate = true;
        }
    });

    // Zachovať focus ak sa práve píše
    let focusedTeamId = null;
    if (document.activeElement && document.activeElement.classList.contains('counter-input')) {
        focusedTeamId = document.activeElement.dataset.teamId;
    }

    if (needsUpdate) {
        window.db.ref().update(updates);
    } else {
        render();
        
        if (focusedTeamId) {
            const inputToFocus = document.querySelector(`.counter-input[data-team-id="${focusedTeamId}"]`);
            if (inputToFocus) {
                inputToFocus.focus();
            }
        }
    }
});

function render() {
    renderGrid();
    renderOverview();
    updateUndoStatus();
}

function renderGrid() {
    gridEl.innerHTML = '';
    const order = currentState.turnOrder;
    
    order.forEach((teamId, index) => {
        const team = currentState.teams[teamId];
        
        const box = document.createElement('div');
        box.className = 'counter-box glass-panel';
        box.style.borderLeftColor = team.cssColor;
        box.style.borderLeftWidth = '8px';
        box.style.borderLeftStyle = 'solid';

        const nameLabel = document.createElement('div');
        nameLabel.className = 'counter-team-name';
        nameLabel.innerHTML = `${team.name} <span style="font-size: 0.9rem; opacity: 0.7;">(${team.color})</span>`;
        nameLabel.style.color = team.cssColor;
        
        const inputDiv = document.createElement('div');
        inputDiv.className = 'counter-input-container';

        const input = document.createElement('input');
        input.type = 'number';
        input.className = 'counter-input';
        input.placeholder = '+ body';
        input.dataset.teamId = teamId;
        input.dataset.index = index;
        
        // Handle input keydown
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitPoints(teamId, input);
            } else if (e.key === 'Tab') {
                e.preventDefault();
                moveFocus(index, e.shiftKey ? -1 : 1);
            }
        });

        inputDiv.appendChild(input);
        box.appendChild(nameLabel);
        box.appendChild(inputDiv);
        
        gridEl.appendChild(box);
    });
}

function renderOverview() {
    overviewEl.innerHTML = '';
    const order = currentState.turnOrder;
    
    order.forEach((teamId) => {
        const team = currentState.teams[teamId];
        
        const statBox = document.createElement('div');
        statBox.className = 'score-stat-box';
        statBox.style.borderColor = team.cssColor;
        
        const nameDiv = document.createElement('div');
        nameDiv.className = 'score-name';
        nameDiv.textContent = team.name;
        nameDiv.style.color = team.cssColor;
        
        const scoreDiv = document.createElement('div');
        scoreDiv.className = 'score-value';
        scoreDiv.textContent = team.score || 0;
        
        statBox.appendChild(nameDiv);
        statBox.appendChild(scoreDiv);
        overviewEl.appendChild(statBox);
    });
}

function submitPoints(teamId, inputEl) {
    const val = parseInt(inputEl.value);
    if (isNaN(val)) {
        inputEl.value = '';
        return; // do nothing if empty or invalid
    }
    
    const team = currentState.teams[teamId];
    const currentScore = team.score || 0;
    const newScore = currentScore + val;
    
    // Save to firebase
    window.db.ref(`state/teams/${teamId}/score`).transaction((currentScore) => {
        return (currentScore || 0) + val;
    }).then(() => {
        // Add to undo stack
        undoStack.push({
            teamId: teamId,
            amount: val
        });
        if (undoStack.length > MAX_UNDO) {
            undoStack.shift();
        }
        updateUndoStatus();
    });
    
    // Clear input
    inputEl.value = '';
    
    // Visual feedback
    inputEl.parentElement.parentElement.classList.add('flash-success');
    setTimeout(() => {
        inputEl.parentElement.parentElement.classList.remove('flash-success');
    }, 300);
}

function moveFocus(currentIndex, direction) {
    const inputs = Array.from(document.querySelectorAll('.counter-input'));
    if (inputs.length === 0) return;
    
    let newIndex = currentIndex + direction;
    if (newIndex < 0) {
        newIndex = inputs.length - 1;
    } else if (newIndex >= inputs.length) {
        newIndex = 0;
    }
    
    inputs[newIndex].focus();
}

function undoLastAction() {
    if (undoStack.length === 0) return;
    
    const lastAction = undoStack.pop();
    const teamId = lastAction.teamId;
    const amount = lastAction.amount;
    
    if (currentState && currentState.teams[teamId]) {
        window.db.ref(`state/teams/${teamId}/score`).transaction((currentScore) => {
            return (currentScore || 0) - amount;
        }).then(() => {
            updateUndoStatus();
        });
    }
}

function updateUndoStatus() {
    undoStatusEl.textContent = `História: ${undoStack.length}/${MAX_UNDO} akcií (Ctrl+Z pre krok späť)`;
}

// Global key handler for Ctrl+Z
window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'z') {
        e.preventDefault();
        undoLastAction();
    }
});
