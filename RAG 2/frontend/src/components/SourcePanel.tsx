import type { Source } from "../types";

interface Props {
  source: Source;
  number: number;
  onClose: () => void;
}

export default function SourcePanel({ source, number, onClose }: Props) {
  return (
    <aside className="source" aria-label={`Source ${number}`}>
      <div className="row">
        <div>
          <h2 className="source-name">{source.filename}</h2>
          <p className="muted small">
            Source {number}
            {source.page ? `, page ${source.page}` : ""}
          </p>
        </div>
        <button className="link" onClick={onClose}>Close</button>
      </div>
      <p className="passage">
        <span>{source.content}</span>
      </p>
    </aside>
  );
}
