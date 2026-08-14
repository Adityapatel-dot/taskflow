import TaskCard from './TaskCard.jsx';

export default function Column({ column, allColumns, onNewTask, onEditTask, onDeleteTask, onMoveTask }) {
  return (
    <section className="column">
      <header className="column-header">
        <h2>{column.name}</h2>
        <span className="count-badge" title="Tasks in this column">
          {column.task_count}
        </span>
      </header>
      <div className="task-list">
        {column.tasks.length === 0 && <p className="muted empty">No tasks</p>}
        {column.tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            columns={allColumns}
            onEdit={() => onEditTask(task)}
            onDelete={() => onDeleteTask(task)}
            onMove={(columnId) => onMoveTask(task, columnId)}
          />
        ))}
      </div>
      <button type="button" className="add-task" onClick={onNewTask}>
        + Add task
      </button>
    </section>
  );
}