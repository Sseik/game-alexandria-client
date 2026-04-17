import { LibraryRow } from "../types/app";

type LibraryListProps = {
  items: LibraryRow[];
  launchingId: number | null;
  onLaunch: (item: LibraryRow) => Promise<void>;
};

export default function LibraryList(
  props: LibraryListProps
): React.JSX.Element {
  if (!props.items.length) {
    return <p className="muted">No games in cloud library yet.</p>;
  }

  return (
    <ul className="list">
      {props.items.map((item) => {
        const game = Array.isArray(item.game)
          ? (item.game[0] ?? null)
          : item.game;
        const platform = Array.isArray(item.platform)
          ? (item.platform[0] ?? null)
          : item.platform;

        return (
          <li key={item.id} className="game-item">
            <div>
              <strong>{game?.title ?? `Game #${item.game_id}`}</strong>
              <p className="muted">
                Platform: {platform?.name ?? item.platform_id}
              </p>
            </div>
            <button
              disabled={props.launchingId === item.id}
              onClick={() => void props.onLaunch(item)}
            >
              {props.launchingId === item.id
                ? "Sending..."
                : "Launch on Desktop"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
