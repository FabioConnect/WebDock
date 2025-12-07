const appNameInput = document.getElementById('appName');
const appUrlInput = document.getElementById('appUrl');
const addAppBtn = document.getElementById('addAppBtn');
const quickUrlInput = document.getElementById('quickUrl');
const quickLaunchBtn = document.getElementById('quickLaunchBtn');
const appsList = document.getElementById('appsList');

// Load apps on startup
loadApps();

async function loadApps() {
    try {
        const apps = await window.electronAPI.getApps();
        renderApps(Array.isArray(apps) ? apps : []);
    } catch (e) {
        console.error('Failed to load apps:', e);
        renderApps([]);
    }
}

function renderApps(apps) {
    appsList.innerHTML = '';
    apps.forEach(app => {
        const card = document.createElement('div');
        card.className = 'app-card';

        const name = document.createElement('h3');
        name.innerText = app.name;

        const url = document.createElement('p');
        url.innerText = app.url;

        const actions = document.createElement('div');
        actions.className = 'actions';

        const launchBtn = document.createElement('button');
        launchBtn.innerText = 'Launch';
        launchBtn.onclick = () => window.electronAPI.launchApp(app.url, app.name);

        const deleteBtn = document.createElement('button');
        deleteBtn.innerText = 'Delete';
        deleteBtn.className = 'delete-btn';
        deleteBtn.onclick = async () => {
            const updatedApps = await window.electronAPI.deleteApp(app.id);
            renderApps(updatedApps);
        };

        actions.appendChild(launchBtn);
        actions.appendChild(deleteBtn);

        card.appendChild(name);
        card.appendChild(url);
        card.appendChild(actions);

        appsList.appendChild(card);
    });
}

addAppBtn.addEventListener('click', async () => {
    const name = appNameInput.value;
    const url = appUrlInput.value;

    if (!name || !url) {
        alert('Please enter both name and URL');
        return;
    }

    const newApp = {
        id: Date.now().toString(),
        name,
        url
    };

    try {
        const updatedApps = await window.electronAPI.saveApp(newApp);
        if (updatedApps && Array.isArray(updatedApps)) {
            renderApps(updatedApps);
            appNameInput.value = '';
            appUrlInput.value = '';
        } else {
            console.error('Received invalid apps list after save');
        }
    } catch (e) {
        console.error('Error saving app:', e);
        alert(`Failed to save app: ${e.message}`);
    }
});

quickLaunchBtn.addEventListener('click', () => {
    const url = quickUrlInput.value;
    if (url) {
        window.electronAPI.launchApp(url);
    }
});
