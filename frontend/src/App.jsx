import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Board from './components/Board.jsx';
import ErrorBanner from './components/ErrorBanner.jsx';

export default function App() {
  const [board, setBoard] = useState(null);
  const [priority, setPriority] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (boardId, priorityFilter) => {
    setError(null);
    try {
      const { board: full } = await api.getBoard(boardId);
      if (priorityFilter) {
        const { tasks } = await api.getTasks(boardId, priorityFilter);
        full.columns = full.columns.map((column) => ({
          ...column,
          tasks: tasks.filter((task) => task.column_id === column.id)
        }));
      }
      setBoard(full);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { boards } = await api.getBoards();
        if (boards.length === 0) {
          setError('No boards exist yet. Create one via the API (POST /api/boards).');
          return;
        }
        await refresh(boards[0].id, priority);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [refresh, priority]);

  const handleDelete = async (task) => {
    try {
      await api.deleteTask(task.id);
      await refresh(board.id, priority);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSave = async (task, { isNew }) => {
    try {
      if (isNew) {
        await api.createTask(board.id, task);
      } else {
        await api.updateTask(task.id, task);
      }
      await refresh(board.id, priority);
    } catch (err) {
      throw err;
    }
  };

  const handleMove = async (task, columnId) => {
    try {
      await api.moveTask(task.id, columnId);
      await refresh(board.id, priority);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="page"><p className="muted">Loading board…</p></div>;

  return (
    <div className="page">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {board && (
        <Board
          board={board}
          priority={priority}
          onPriorityChange={setPriority}
          onSave={handleSave}
          onDelete={handleDelete}
          onMove={handleMove}
        />
      )}
    </div>
  );
}