import { UserProfile } from "../types/app";

type ProfileBarProps = {
  profile: UserProfile;
  onSignOut: () => Promise<void>;
};

export default function ProfileBar(props: ProfileBarProps): React.JSX.Element {
  return (
    <section className="card">
      <div className="row spread">
        <div>
          <h2>{props.profile.username}</h2>
          <p className="muted">{props.profile.email}</p>
        </div>
        <button className="secondary" onClick={() => void props.onSignOut()}>
          Sign Out
        </button>
      </div>

      <p className="muted">
        Remote launch is bound to your account email: {props.profile.email}
      </p>
    </section>
  );
}
