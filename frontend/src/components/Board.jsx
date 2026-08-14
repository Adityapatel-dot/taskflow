import { useState } from 'react';
import Column from './Column.jsx';
import TaskForm from './TaskForm.jsx';

const PRIORITY_FILTERS = ['', 'Low', 'Medium', 'High'];

export default function Board({ board, priority, onPriorityChange, onSave, onDelete, onMove }) {
  const [modal, setModal] = useState(null);

  return (
    <>
      <header className="board-header">
        <h1>{board.name}</h1>
        <div className="board-actions">
          <div className="priority-filter" role="group" aria-label="Filter by priority">
            {PRIORITY_FILTERS.map((value) => (
              <button
                key={value || 'all'}
                type="button"
                className={priority === value ? 'active' : ''}
                onClick={() => onPriorityChange(value)}
              >
                {value === '' ? 'All' : value}
              </button>
            ))}
          </div>
          <button type="button" className="primary" onClick={() => setModal({})}>
            + New task
          </button>
        </div>
        {priority && <p className="muted">Showing only {priority} priority tasks.</p>}
      </header>

      <div className="board">
        {board.columns.map((column) => (
          <Column
            key={column.id}
            column={column}
            allColumns={board.columns}
            onNewTask={() => setModal({ columnId: column.id })}
            onEditTask={(task) => setModal({ task })}
            onDeleteTask={onDelete}
            onMoveTask={onMove}
          />
        ))}
      </div>

      {modal && (
        <TaskForm
          board={board}
          task={modal.task}
          initialColumnId={modal.columnId}
          onClose={() => setModal(null)}
          onSave={async (task, options) => {
            await onSave(task, options);
            setModal(null);
          }}
        />
      )}
    </>
  );
}