// Auto-generated from your database schema — do not edit by hand.
// Regenerates automatically whenever a table is created or altered.

export type GameAdminRolesRow = {
  id: string
  userId: string
  role: string
}

export type GameCategorySettingsRow = {
  id: string
  enabledCategories: string
  updatedAt: string
}

export type GamePlayersRow = {
  id: string
  roomId: string
  userId: string
  name: string
  birthdate: string
  score: number | string
  bet: string | null
  answer: string | null
  isConnected: boolean
  createdAt: string
}

export type GameQuestionsRow = {
  id: string
  category: string
  type: string
  text: string
  videoUrl: string | null
  correctAnswer: string
  wrong_1: string
  wrong_2: string
  wrong_3: string
  municipality: string | null
  createdAt: string
  userId: string | null
  imageUrl: string | null
}

export type GameRoomsRow = {
  id: string
  code: string
  status: string
  phase: string
  pointsToWin: number | string
  municipality: string
  currentCategory: string | null
  currentQuestionId: string | null
  correctAnswer: string | null
  activePlayerId: string | null
  diceTarget: number | string | null
  streak: number | string
  updatedAt: string
  userId: string | null
  startedAt: string | null
  playerCount: number | string
  endedAt: string | null
  onlinePlayerCount: number | string
}

export type GameSessionsRow = {
  id: string
  roomCode: string
  status: string
  phase: string
  startedAt: string
  updatedAt: string
  endedAt: string | null
  playerCount: number | string
  onlinePlayerCount: number | string
}

export type UsersRow = {
  id: string
  email: string
  emailVerified: number | string | null
  displayName: string | null
  avatarUrl: string | null
  phone: string | null
  phoneVerified: number | string | null
  role: string | null
  metadata: string | null
  createdAt: string
  updatedAt: string
  lastSignIn: string
}
