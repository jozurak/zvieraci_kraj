const urlParams = new URLSearchParams(window.location.search);
const stationId = parseInt(urlParams.get('id'));

if (isNaN(stationId) || stationId < 0 || stationId > 5) {
    window.location.href = 'index.html';
}

const currentStation = window.STATIONS[stationId];
const nextStationId = (stationId + 1) % 6;

// Set title and styles
document.getElementById('station-title').textContent = currentStation.name;
document.querySelector('header').style.borderBottom = `4px solid ${currentStation.cssColor}`;
document.body.style.background = `radial-gradient(circle at top, ${currentStation.cssColor}22 0%, var(--bg-dark) 80%)`;

const teamsListEl = document.getElementById('teams-list');

// Listen to Firebase
const stateRef = window.db.ref('state');
stateRef.on('value', (snapshot) => {
    const state = snapshot.val();
    if (!state || !state.teams) return;

    teamsListEl.innerHTML = '';
    
    // Iterate over all teams
    for (const [teamId, teamData] of Object.entries(state.teams)) {
        // Count how many members of this team are at the current station
        const membersAtStationCount = teamData.positions.filter(pos => pos === stationId).length;
        
        for (let i = 0; i < membersAtStationCount; i++) {
            const teamBox = document.createElement('div');
            teamBox.className = 'team-box';
            teamBox.style.borderLeftColor = teamData.cssColor;
            
            teamBox.innerHTML = `
                <div class="team-name" style="color: ${teamData.cssColor}; display: flex; flex-direction: column;">
                    ${teamData.name}
                    <span style="font-size: 0.8rem; font-weight: normal; opacity: 0.7;">(${teamData.color})</span>
                </div>
                <div class="team-action">Odísť &#8594;</div>
            `;
            
            teamBox.addEventListener('click', () => {
                teamBox.style.pointerEvents = 'none';
                teamBox.style.opacity = '0.5';
                moveTeamMember(teamId);
            });
            
            teamsListEl.appendChild(teamBox);
        }
    }
    
    if (teamsListEl.innerHTML === '') {
        teamsListEl.innerHTML = '<p style="text-align: center; padding: 2rem; color: var(--text-muted); font-size: 1.2rem;">Nikto tu nie je.</p>';
    }
});

function moveTeamMember(teamId) {
    window.db.ref(`state/teams/${teamId}/positions`).transaction((positions) => {
        if (positions) {
            const indexToUpdate = positions.indexOf(stationId);
            if (indexToUpdate !== -1) {
                positions[indexToUpdate] = nextStationId;
            }
        }
        return positions;
    });
}
