const form = document.getElementById('kudos-form');
const currentUserSelect = document.getElementById('current-user');
const recipientSelect = document.getElementById('recipient');
const messageInput = document.getElementById('message');
const feedList = document.getElementById('feed-list');
const feedFeedback = document.getElementById('feed-feedback');
const formFeedback = document.getElementById('form-feedback');
const refreshButton = document.getElementById('refresh-feed');
const userRoleBadge = document.getElementById('user-role');

let users = [];
let currentUser = null;

async function fetchUsers() {
  try {
    const response = await fetch('/api/users');
    const data = await response.json();
    users = data;
    populateUserSelectors();
  } catch (error) {
    console.error('Unable to load users:', error);
    formFeedback.textContent = 'Failed to load user directory.';
  }
}

function populateUserSelectors() {
  currentUserSelect.innerHTML = '';
  recipientSelect.innerHTML = '';

  users.forEach((user) => {
    const option = document.createElement('option');
    option.value = user.id;
    option.textContent = user.display_name + (user.role === 'admin' ? ' (admin)' : '');
    currentUserSelect.appendChild(option);
  });

  const persistedId = localStorage.getItem('kudos_current_user');
  if (persistedId && users.some((u) => u.id.toString() === persistedId)) {
    currentUserSelect.value = persistedId;
  }

  updateCurrentUser();
}

function updateCurrentUser() {
  const selectedId = parseInt(currentUserSelect.value, 10);
  currentUser = users.find((user) => user.id === selectedId) || null;
  localStorage.setItem('kudos_current_user', selectedId);
  userRoleBadge.textContent = currentUser ? currentUser.role.toUpperCase() : '';
  userRoleBadge.style.display = currentUser ? 'inline-flex' : 'none';
  populateRecipientOptions();
  loadFeed();
}

function populateRecipientOptions() {
  recipientSelect.innerHTML = '';
  users.forEach((user) => {
    if (!currentUser || user.id === currentUser.id) return;
    const option = document.createElement('option');
    option.value = user.id;
    option.textContent = user.display_name;
    recipientSelect.appendChild(option);
  });
}

async function loadFeed() {
  feedFeedback.textContent = 'Loading feed...';
  feedList.innerHTML = '';

  try {
    const response = await fetch('/api/kudos');
    const kudos = await response.json();
    if (!Array.isArray(kudos) || kudos.length === 0) {
      feedFeedback.textContent = 'No kudos have been submitted yet.';
      return;
    }

    feedFeedback.textContent = '';
    kudos.forEach((item) => {
      const itemEl = document.createElement('article');
      itemEl.className = 'feed-item';

      const text = document.createElement('p');
      text.textContent = item.message;
      itemEl.appendChild(text);

      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.innerHTML = `
        <span>From: <strong>${item.sender_name}</strong></span>
        <span>To: <strong>${item.recipient_name}</strong></span>
        <span>${new Date(item.created_at).toLocaleString()}</span>
      `;
      itemEl.appendChild(meta);

      if (currentUser && currentUser.role === 'admin') {
        const actions = document.createElement('div');
        actions.className = 'card-actions';

        const hideButton = document.createElement('button');
        hideButton.type = 'button';
        hideButton.className = 'hide';
        hideButton.textContent = 'Hide';
        hideButton.addEventListener('click', () => hideKudos(item.id));

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = 'Delete';
        deleteButton.addEventListener('click', () => deleteKudos(item.id));

        actions.appendChild(hideButton);
        actions.appendChild(deleteButton);
        itemEl.appendChild(actions);
      }

      feedList.appendChild(itemEl);
    });
  } catch (error) {
    console.error('Unable to load kudos feed:', error);
    feedFeedback.textContent = 'Unable to load kudos feed at this time.';
  }
}

async function submitKudos(event) {
  event.preventDefault();
  formFeedback.textContent = '';

  if (!currentUser) {
    formFeedback.textContent = 'Select a user before submitting kudos.';
    return;
  }

  const recipientId = parseInt(recipientSelect.value, 10);
  const message = messageInput.value.trim();

  if (!recipientId || message.length === 0) {
    formFeedback.textContent = 'Please select a recipient and enter a message.';
    return;
  }

  try {
    const response = await fetch('/api/kudos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': currentUser.id
      },
      body: JSON.stringify({ recipientId, message })
    });

    const result = await response.json();
    if (!response.ok) {
      formFeedback.textContent = result.message || 'Submission failed.';
      return;
    }

    formFeedback.style.color = '#16a34a';
    formFeedback.textContent = result.message || 'Kudos sent successfully.';
    messageInput.value = '';
    loadFeed();
    setTimeout(() => {
      formFeedback.textContent = '';
      formFeedback.style.color = 'var(--danger)';
    }, 3000);
  } catch (error) {
    console.error('Kudos submit error:', error);
    formFeedback.textContent = 'Unable to submit kudos right now.';
  }
}

async function hideKudos(kudosId) {
  const reason = prompt('Enter a short reason for hiding this kudos:');
  if (!reason || reason.trim().length === 0) {
    return;
  }

  try {
    const response = await fetch(`/api/kudos/${kudosId}/hide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': currentUser.id
      },
      body: JSON.stringify({ reason })
    });

    if (!response.ok) {
      const result = await response.json();
      alert(result.message || 'Unable to hide kudos.');
      return;
    }

    loadFeed();
  } catch (error) {
    console.error('Hide kudos error:', error);
    alert('Unable to hide kudos right now.');
  }
}

async function deleteKudos(kudosId) {
  if (!confirm('Delete this kudos permanently?')) {
    return;
  }

  try {
    const response = await fetch(`/api/kudos/${kudosId}`, {
      method: 'DELETE',
      headers: {
        'X-User-Id': currentUser.id
      }
    });

    if (!response.ok) {
      const result = await response.json();
      alert(result.message || 'Unable to delete kudos.');
      return;
    }

    loadFeed();
  } catch (error) {
    console.error('Delete kudos error:', error);
    alert('Unable to delete kudos right now.');
  }
}

currentUserSelect.addEventListener('change', updateCurrentUser);
form.addEventListener('submit', submitKudos);
refreshButton.addEventListener('click', loadFeed);

fetchUsers();
