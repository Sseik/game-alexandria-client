import { useEffect, useState } from "react";
import AuthPanel from "./components/AuthPanel";
import LibraryList from "./components/LibraryList";
import ProfileBar from "./components/ProfileBar";
import { CHANNEL_PREFIX, supabase } from "./lib/supabase";
import {
  GameLaunchCommand,
  GameLaunchResponse,
  LibraryRow,
  UserProfile
} from "./types/app";

function firstOrSelf<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function normalizeLibraryRows(rows: LibraryRow[]): LibraryRow[] {
  return rows.map((row) => ({
    ...row,
    game: firstOrSelf(row.game),
    platform: firstOrSelf(row.platform)
  }));
}

function createRequestId(): string {
  const maybeCrypto = globalThis.crypto as
    | (Crypto & { randomUUID?: () => string })
    | undefined;

  if (maybeCrypto?.randomUUID) {
    return maybeCrypto.randomUUID();
  }

  if (maybeCrypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    maybeCrypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    return `req-${hex}`;
  }

  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function App(): React.JSX.Element {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [items, setItems] = useState<LibraryRow[]>([]);
  const [status, setStatus] = useState("");
  const [launchingId, setLaunchingId] = useState<number | null>(null);

  useEffect(() => {
    const run = async () => {
      const { data } = await supabase.auth.getSession();
      const email = data.session?.user.email || null;
      setSessionEmail(email);
    };
    void run();

    const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSessionEmail(session?.user.email || null);

      if (event === "PASSWORD_RECOVERY") {
        const newPassword = prompt("Enter your new password:");
        if (newPassword) {
          await updatePassword(newPassword);
        }
      }
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!sessionEmail) {
      setProfile(null);
      setItems([]);
      return;
    }

    const run = async () => {
      setBusy(true);
      setStatus("Loading your profile...");

      const { data: userRow } = await supabase
        .from("app_user")
        .select("id, username, email, role_id")
        .eq("email", sessionEmail)
        .maybeSingle();

      if (userRow) {
        setProfile(userRow as UserProfile);
      }

      setStatus("Loading cloud library...");

      const { data: libraryRows, error } = await supabase
        .from("user_library")
        .select(
          "id, executable_path, game_id, platform_id, game(id, title, cover_url), platform(id, name)"
        )
        .eq("app_user_id", userRow?.id ?? -1)
        .order("id", { ascending: false });

      if (error) {
        setStatus(`Failed to load library: ${error.message}`);
      } else {
        setItems(normalizeLibraryRows((libraryRows ?? []) as LibraryRow[]));
        setStatus("Ready.");
      }

      setBusy(false);
    };

    void run();
  }, [sessionEmail]);

  const signIn = async () => {
    setLoading(true);
    setStatus("Signing in...");
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    setLoading(false);
    setStatus(error ? error.message : "Signed in.");
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setStatus("Signed out.");
  };

  const resetPassword = async () => {
    if (!email) {
      setStatus("Please enter your email first.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin // Поверне користувача на цей же сайт
    });
    setLoading(false);
    setStatus(error ? error.message : "Password reset email sent!");
  };

  const updatePassword = async (newPassword: string) => {
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoading(false);
    if (error) setStatus(error.message);
    else setStatus("Password updated successfully! You can now log in.");
  };

  const launchRemote = async (item: LibraryRow) => {
    if (!profile) {
      setStatus("No linked desktop profile found for this account.");
      return;
    }

    setLaunchingId(item.id);
    setStatus("Preparing launch command...");

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let launchResolved = false;
    let expectedClose = false;

    try {
      const platform = Array.isArray(item.platform)
        ? (item.platform[0] ?? null)
        : item.platform;

      const requestId = createRequestId();
      const command: GameLaunchCommand = {
        targetEmail: profile.email,
        gameId: String(item.game_id),
        platformName: platform?.name ?? "Unknown",
        timestamp: Date.now(),
        requestId
      };

      channel = supabase.channel(CHANNEL_PREFIX, {
        config: {
          broadcast: { self: true }
        }
      });

      const timeout = setTimeout(() => {
        if (launchResolved) {
          return;
        }

        launchResolved = true;
        expectedClose = true;
        setStatus(
          "Launch command sent. No response from desktop yet (timeout)."
        );
        setLaunchingId(null);
        if (channel) {
          void supabase.removeChannel(channel);
        }
      }, 20000);

      channel
        .on(
          "broadcast",
          { event: "launch_response" },
          (payload: { payload: GameLaunchResponse }) => {
            if (payload.payload.requestId !== requestId) return;

            launchResolved = true;
            expectedClose = true;
            clearTimeout(timeout);
            setStatus(
              payload.payload.status === "success"
                ? "Desktop acknowledged launch."
                : `Launch failed: ${payload.payload.message ?? "unknown error"}`
            );
            setLaunchingId(null);
            if (channel) {
              void supabase.removeChannel(channel);
            }
          }
        )
        .subscribe(async (state) => {
          if (state === "SUBSCRIBED") {
            if (!channel) {
              clearTimeout(timeout);
              setLaunchingId(null);
              setStatus("Launch channel was not initialized correctly.");
              return;
            }

            const sendResult = await channel.send({
              type: "broadcast",
              event: "launch_game",
              payload: command
            });

            if (sendResult !== "ok") {
              launchResolved = true;
              expectedClose = true;
              clearTimeout(timeout);
              setLaunchingId(null);
              setStatus(`Failed to send launch command: ${sendResult}`);
              if (channel) {
                void supabase.removeChannel(channel);
              }
              return;
            }

            setStatus("Launch command sent. Waiting for desktop response...");
            return;
          }

          if (
            state === "CHANNEL_ERROR" ||
            state === "TIMED_OUT" ||
            state === "CLOSED"
          ) {
            if (launchResolved || expectedClose) {
              return;
            }

            launchResolved = true;
            expectedClose = true;
            clearTimeout(timeout);
            setLaunchingId(null);
            setStatus(
              `Realtime channel issue: ${state}. Check mobile network and retry.`
            );
            if (channel) {
              void supabase.removeChannel(channel);
            }
          }
        });
    } catch (error) {
      launchResolved = true;
      expectedClose = true;
      setLaunchingId(null);
      setStatus(
        error instanceof Error
          ? `Launch setup failed: ${error.message}`
          : "Launch setup failed due to an unknown error."
      );

      if (channel) {
        void supabase.removeChannel(channel);
      }
    }
  };

  return (
    <main className="container">
      {!sessionEmail ? (
        <AuthPanel
          email={email}
          password={password}
          loading={loading}
          onEmail={setEmail}
          onPassword={setPassword}
          onSignIn={signIn}
          onResetPassword={resetPassword}
        />
      ) : (
        <>
          {profile ? (
            <ProfileBar profile={profile} onSignOut={signOut} />
          ) : null}

          <section className="card">
            <h3>Cloud Library</h3>
            {busy ? <p className="muted">Loading...</p> : null}
            <LibraryList
              items={items}
              launchingId={launchingId}
              onLaunch={launchRemote}
            />
          </section>
        </>
      )}

      {status ? <p className="status">{status}</p> : null}
    </main>
  );
}
