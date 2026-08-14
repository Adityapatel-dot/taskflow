export default function TaskCard({ task, columns, onEdit, onDelete, onMove }) {
  const moveTo = (event) => {
    const columnId = Number(event.target.value);
    if (!columnId || columnId === task.column_id) return;
    onMove(columnId);
  };

  const created = new Date(task.created_at + 'Z').toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  return (
    <article className={`task-card priority-${task.priority.toLowerCase()}`}>
      <div className="task-card-top">
        <span className={`badge priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
        <span className="muted date" title="Created date">
          {created}
        </span>
      </div>
      <h3>{task.title}</h3>
      {task.description && <p className="description">{task.description}</p>}

      <div className="task-card-actions">
        <select
          value={task.column_id}
          onChange={moveTo}
          aria-label={`Move "${task.title}" to another column`}
        >
          {columns.map((column) => (
            <option key={column.id} value={column.id}>
              {column.name}
            </option>
          ))}
        </select>
        <div className="spacer" />
        <button type="button" onClick={onEdit} title="Edit task">
          Edit
        </button>
        <button type="button" className="danger" onClick={onDelete} title="Delete task">
          Delete
        </button>
      </div>
    </article>
  );
}