type AuthPanelProps = {
  email: string;
  password: string;
  loading: boolean;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  onSignIn: () => Promise<void>;
  onSignUp: () => Promise<void>;
};

export default function AuthPanel(props: AuthPanelProps): React.JSX.Element {
  return (
    <section className="card">
      <h1>Game Alexandria Remote</h1>
      <p>Log in with the same account as your desktop app.</p>

      <label>
        Email
        <input
          type="email"
          value={props.email}
          onChange={(e) => props.onEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </label>

      <label>
        Password
        <input
          type="password"
          value={props.password}
          onChange={(e) => props.onPassword(e.target.value)}
          placeholder="********"
        />
      </label>

      <div className="row">
        <button disabled={props.loading} onClick={() => void props.onSignIn()}>
          {props.loading ? "Please wait..." : "Sign In"}
        </button>
        <button
          className="secondary"
          disabled={props.loading}
          onClick={() => void props.onSignUp()}
        >
          Sign Up
        </button>
      </div>
    </section>
  );
}
