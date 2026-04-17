export type UserProfile = {
  id: number;
  username: string;
  email: string;
  role_id?: number;
};

export type LibraryRow = {
  id: number;
  executable_path: string | null;
  game_id: number;
  platform_id: number;
  game:
    | {
        id: number;
        title: string;
        cover_url: string | null;
      }
    | {
        id: number;
        title: string;
        cover_url: string | null;
      }[]
    | null;
  platform:
    | {
        id: number;
        name: string;
      }
    | {
        id: number;
        name: string;
      }[]
    | null;
};

export type GameLaunchCommand = {
  targetEmail: string;
  gameId: string;
  platformName: string;
  timestamp: number;
  requestId: string;
};

export type GameLaunchResponse = {
  requestId: string;
  status: "success" | "failed" | "offline";
  message?: string;
};
