async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
  } catch {
    throw new Error('Could not reach the server. Is the backend running on port 3001?');
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // keep the generic message if the body is not JSON
    }
    throw new Error(message);
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  getBoards: () => request('/boards'),
  getBoard: (boardId) => request(`/boards/${boardId}`),
  getTasks: (boardId, priority) =>
    request(`/boards/${boardId}/tasks${priority ? `?priority=${priority}` : ''}`),
  createTask: (boardId, task) =>
    request(`/boards/${boardId}/tasks`, { method: 'POST', body: JSON.stringify(task) }),
  updateTask: (taskId, task) =>
    request(`/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify(task) }),
  deleteTask: (taskId) => request(`/tasks/${taskId}`, { method: 'DELETE' }),
  moveTask: (taskId, columnId) =>
    request(`/tasks/${taskId}/move`, { method: 'PATCH', body: JSON.stringify({ columnId }) })
};