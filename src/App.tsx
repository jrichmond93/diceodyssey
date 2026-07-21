import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type SyntheticEvent } from 'react'
import { DndProvider } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'
import { TouchBackend } from 'react-dnd-touch-backend'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth0 } from '@auth0/auth0-react'
import { AppFooter } from './components/AppFooter'
import { ResolveDiceAnimation } from './components/ResolveDiceAnimation'
import { AboutPage } from './pages/AboutPage'
import { AeolusAndWindsPage } from './pages/AeolusAndWindsPage'
import { ApologoiPage } from './pages/ApologoiPage'
import { OdysseyLoreIndexPage } from './pages/OdysseyLoreIndexPage'
import { ContactPage } from './pages/ContactPage'
import { CyclopsPolyphemusPage } from './pages/CyclopsPolyphemusPage'
import { FAQ_ITEMS, FaqPage } from './pages/FaqPage'
import { HowToPlayPage } from './pages/HowToPlayPage'
import { LaestrygoniansPage } from './pages/LaestrygoniansPage'
import { LegalPage } from './pages/LegalPage'
import { LotusEatersPage } from './pages/LotusEatersPage'
import { CircesIslandPage } from './pages/CircesIslandPage'
import { UnderworldTiresiasPage } from './pages/UnderworldTiresiasPage'
import { TheOdysseyPage } from './pages/TheOdysseyPage'
import { SirensScyllaCharybdisPage } from './pages/SirensScyllaCharybdisPage'
import { ReturnToIthacaPage } from './pages/ReturnToIthacaPage'
import { OpponentBioPage } from './pages/OpponentBioPage'
import { OpponentsPage } from './pages/OpponentsPage'
import { ProfilePage } from './pages/ProfilePage'
import { MythicRevealHowToPlayPage } from './pages/MythicRevealHowToPlayPage'
import { MythicRevealPage } from './pages/MythicRevealPage'
import { SpaceRacePage } from './pages/SpaceRacePage'
import { SpaceRaceHowToPlayPage } from './pages/SpaceRaceHowToPlayPage'
import { VoyageHomeHowToPlayPage } from './pages/VoyageHomeHowToPlayPage'
import { VoyageHomePage } from './pages/VoyageHomePage'
import { emptyAllocation, gameReducer, initialGameState } from './reducers/gameReducer'
import type { Allocation, Difficulty, GameMode, GameState, TurnResolutionPlaybackStage } from './types'
import { AI_CHARACTERS, findAICharacterBySlug, OPPONENT_THUMBNAIL_FALLBACK_SRC } from './data/aiCharacters'
import { findGameBySlug, GAME_CATALOG, SPACE_RACE_GAME } from './data/games'
import { chooseVoyageHomeAction } from './voyageHome/ai'
import { DEFAULT_TARGET_LEAGUES } from './voyageHome/constants'
import { initialVoyageHomeState, voyageHomeReducer } from './voyageHome/reducer'
import type { VoyageHomeAiProfile, VoyageHomeState } from './voyageHome/types'
import { chooseMythicRevealAction } from './mythicReveal/ai'
import { MYTHIC_IMAGE_MANIFEST } from './mythicReveal/constants'
import { initialMythicRevealState, mythicRevealReducer } from './mythicReveal/reducer'
import { getCurrentPlayer as getMythicCurrentPlayer } from './mythicReveal/selectors'
import type { MythicRevealAiProfile } from './mythicReveal/types'
import { buildPostGameNarrative } from './utils/buildPostGameNarrative'
import { preloadDiceAnimationAssets } from './utils/dieAssets'
import { loadHomeLaunchState, saveHomeLaunchState } from './utils/homeLaunchState'
import {
  getMultiplayerEligibility,
  mapAuthUserToMultiplayerIdentity,
  type AuthUserProfile,
} from './multiplayer/auth'
import {
  getPlayerAvatarSrc,
  PLAYER_AVATAR_FALLBACK_SRC,
} from './multiplayer/avatarCatalog'
import { getAuth0EnvConfig } from './multiplayer/env'
import { getUnifiedPlayFeatureFlags } from './multiplayer/env'
import { createSessionRealtimeController, type SessionRealtimeController } from './multiplayer/realtime'
import type { RealtimeEvent, SessionLifecycleAck, SessionSnapshot, TurnAck } from './multiplayer/types'

const HELP_STORAGE_KEY = 'dice-odysseys-help-open'
const AI_THINK_DELAY_MS = 600
const VOYAGE_AI_THINK_DELAY_MS = 500
const MYTHIC_AI_THINK_DELAY_MS = 500
const VOYAGE_ROLL_SPIN_MS = 900
const VOYAGE_ROLL_RESULT_REVEAL_MS = 1400
const MYTHIC_ROLL_SPIN_MS = 900
const MYTHIC_ROLL_RESULT_REVEAL_MS = 2200
const VOYAGE_SHIPWRECK_REVEAL_MS = 2000
const RESOLVE_STAGE_DELAY_MS = 240
const REDUCED_MOTION_STAGE_DELAY_MS = 80
const REDUCED_MOTION_AI_DELAY_MS = 200
const RESOLVE_ANIMATION_MS = 2000
const HUMAN_WIN_CELEBRATION_MS = 4200
const HUMAN_WIN_REDUCED_MOTION_MS = 2400
const HUMAN_WIN_SCROLL_LEAD_MS = 260
const ONLINE_PRIMARY_WAIT_TIMEOUT_MS = 60000
const ONLINE_DECISION_WAIT_TIMEOUT_MS = 60000
const SHOW_DEBUG_CONTROLS = /^(1|true)$/i.test(import.meta.env.VITE_SHOW_DEBUG_CONTROLS ?? '')
const SITE_ORIGIN = 'https://diceodysseys.com'
const DEFAULT_SOCIAL_IMAGE_PATH = '/assets/branding/dice-odyssey-logo.png'

const HOME_PROMO_CARDS = [
  {
    title: 'Dog Weave',
    href: 'https://www.dogweave.com/',
    description:
      'Interactive simulator where you can combine different breeds of dog, predict trait blends, and explore multi-generation outcomes.',
  },
  {
    title: 'Ideal Match AI',
    href: 'https://www.idealmatchai.com/',
    description:
      'AI-powered platform that helps users generate a romantic match based on their personalized profile in minutes.',
  },
  {
    title: 'Trump Derangement Syndrome',
    href: 'https://tds.policyclown.com',
    description:
      'Commentary or reactions to Donald Trump that are disproportionate, hysterical, or factually unmoored.',
  },
  {
    title: 'UFO Files Watch',
    href: 'https://ufofileswatch.com/',
    description:
      'Public records tracker for government UFO and UAP disclosures, built for reliable, well-organized access to official documents without speculation.',
  },
] as const

interface SeoMeta {
  title: string
  description: string
  path: string
  robots?: string
  imagePath?: string
}

const upsertMetaTag = (attribute: 'name' | 'property', key: string, content: string) => {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }

  tag.setAttribute('content', content)
}

const upsertCanonicalLink = (href: string) => {
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.setAttribute('rel', 'canonical')
    document.head.appendChild(canonical)
  }

  canonical.setAttribute('href', href)
}

const upsertJsonLdScript = (id: string, payload: Record<string, unknown> | null) => {
  const selector = `script[type="application/ld+json"][data-seo-id="${id}"]`
  let script = document.head.querySelector<HTMLScriptElement>(selector)

  if (!payload) {
    script?.remove()
    return
  }

  if (!script) {
    script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.seoId = id
    document.head.appendChild(script)
  }

  script.textContent = JSON.stringify(payload)
}

const buildAbsoluteUrl = (path: string): string => `${SITE_ORIGIN}${path === '/' ? '' : path}`

const buildAbsoluteImageUrl = (path?: string): string => {
  const imagePath = path ?? DEFAULT_SOCIAL_IMAGE_PATH
  return imagePath.startsWith('http') ? imagePath : `${SITE_ORIGIN}${imagePath}`
}

const humanWinConfetti = [
  { left: 3, delay: 0, duration: 1850, colorClass: 'text-cyan-300' },
  { left: 9, delay: 180, duration: 2050, colorClass: 'text-emerald-300' },
  { left: 15, delay: 60, duration: 1950, colorClass: 'text-fuchsia-300' },
  { left: 21, delay: 320, duration: 2120, colorClass: 'text-cyan-200' },
  { left: 27, delay: 120, duration: 1880, colorClass: 'text-emerald-200' },
  { left: 33, delay: 260, duration: 2200, colorClass: 'text-fuchsia-200' },
  { left: 39, delay: 80, duration: 2000, colorClass: 'text-cyan-300' },
  { left: 45, delay: 210, duration: 1920, colorClass: 'text-emerald-300' },
  { left: 51, delay: 140, duration: 2160, colorClass: 'text-fuchsia-300' },
  { left: 57, delay: 40, duration: 1860, colorClass: 'text-cyan-200' },
  { left: 63, delay: 280, duration: 2060, colorClass: 'text-emerald-200' },
  { left: 69, delay: 100, duration: 1980, colorClass: 'text-fuchsia-200' },
  { left: 75, delay: 360, duration: 2140, colorClass: 'text-cyan-300' },
  { left: 81, delay: 190, duration: 1900, colorClass: 'text-emerald-300' },
  { left: 87, delay: 70, duration: 2080, colorClass: 'text-fuchsia-300' },
  { left: 93, delay: 240, duration: 1960, colorClass: 'text-cyan-200' },
]

const homeTestimonials = [
  {
    quote: 'Fast turns, meaningful choices, and just enough chaos to stay exciting.',
    author: 'William H.',
  },
  {
    quote: 'The mix of movement, claims, and sabotage makes every match feel different.',
    author: 'Alexa R.',
  },
  {
    quote: 'Easy to learn, hard to master. Great for quick solo sessions and rematches.',
    author: 'Beany S.',
  },
]

type ResolveAnimationVariant = 'rolling' | 'skip'
type VoyageRollDieColor = 'red' | 'blue' | 'green'
type HomeStartMode = 'INSTANT' | 'HOTSEAT' | 'ONLINE'
type OnlineWaitState = 'IDLE' | 'WAITING_PRIMARY' | 'WAITING_DECISION'
type HybridSeatMode = 'auto' | 'human' | 'ai'

const AI_SLUG_TO_VOYAGE_PROFILE: Record<string, VoyageHomeAiProfile> = {
  zeus: 'posei',
  posey: 'posei',
  posei: 'posei',
  odys: 'odys',
  poly: 'poly',
  polly: 'poly',
}

const AI_SLUG_TO_MYTHIC_PROFILE: Record<string, MythicRevealAiProfile> = {
  circe: 'circe',
  poly: 'poly',
  polly: 'poly',
}

const buildMythicAiProfileForSelection = (selectedAiSlug?: string): MythicRevealAiProfile => {
  if (!selectedAiSlug) {
    return 'circe'
  }

  return AI_SLUG_TO_MYTHIC_PROFILE[selectedAiSlug.toLowerCase()] ?? 'circe'
}

const pickTwoDistinctRandomImageIds = (imageIds: string[]): [string, string] | undefined => {
  if (imageIds.length < 2) {
    return undefined
  }

  const firstIndex = Math.floor(Math.random() * imageIds.length)
  const first = imageIds[firstIndex]
  const remaining = imageIds.filter((_, index) => index !== firstIndex)
  const second = remaining[Math.floor(Math.random() * remaining.length)]

  return [first, second]
}

const buildMythicRematchImageIds = (previousImageIds: string[]): [string, string] | undefined => {
  const allImageIds = MYTHIC_IMAGE_MANIFEST.map((entry) => entry.id)
  const previous = new Set(previousImageIds)
  const eligible = allImageIds.filter((id) => !previous.has(id))

  // Prefer a full image rotation that excludes both images from the last game.
  return pickTwoDistinctRandomImageIds(eligible) ?? pickTwoDistinctRandomImageIds(allImageIds)
}

type MatchStartState =
  | 'IDLE'
  | 'LOCKING_PLAN'
  | 'SEARCHING_PLAYERS'
  | 'SEAT_UPDATE'
  | 'MATCH_FOUND'
  | 'AUTO_FILLING_AI'
  | 'WAITING_USER_DECISION'
  | 'STARTING'
  | 'ENTERED_MATCH'
  | 'CANCELLED'
  | 'ERROR'

interface ActiveOpponent {
  id: string
  shortName: string
  slug: string
  fullName?: string
}

interface PresenceDirectoryEntry {
  userId: string
  displayName: string
  avatarKey?: string
  status?: 'Available' | 'In Lobby' | 'In Match'
  sessionId?: string
}

interface PresenceSnapshotPayload {
  availableNow?: PresenceDirectoryEntry[]
}

interface ProfileDisplayNamePayload {
  profile?: {
    displayName?: string | null
    avatarKey?: string | null
  }
}

const withAvatarFallback = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget
  if (image.src.endsWith(PLAYER_AVATAR_FALLBACK_SRC)) {
    return
  }

  image.src = PLAYER_AVATAR_FALLBACK_SRC
}

const withOpponentThumbnailFallback = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget
  if (image.src.endsWith(OPPONENT_THUMBNAIL_FALLBACK_SRC)) {
    return
  }

  image.src = OPPONENT_THUMBNAIL_FALLBACK_SRC
}

const allDiceAllocated = (allocation: Allocation): boolean =>
  allocation.move.length + allocation.claim.length + allocation.sabotage.length === 6

const buildApiErrorMessage = async (response: Response, fallback: string): Promise<string> => {
  const raw = await response.text().catch(() => '')

  let detail: string | undefined
  if (raw) {
    try {
      const payload = JSON.parse(raw) as { error?: string; detail?: string; reason?: string }
      detail = payload?.detail ?? payload?.error ?? payload?.reason
    } catch {
      detail = raw.trim()
    }
  }

  if (!detail) {
    return `${fallback} (${response.status})`
  }

  return `${fallback} (${response.status}): ${detail}`
}

const getNormalizedPathname = (pathname: string): string => {
  if (pathname.length <= 1) {
    return pathname
  }

  return pathname.replace(/\/+$/, '')
}

const getOpponentBioSlug = (pathname: string): string | undefined => {
  const prefix = '/opponents/'

  if (!pathname.startsWith(prefix)) {
    return undefined
  }

  const slug = pathname.slice(prefix.length)
  return slug.length > 0 ? slug : undefined
}

const getGameSlugFromPath = (pathname: string): string | undefined => {
  const prefix = '/games/'

  if (!pathname.startsWith(prefix)) {
    return undefined
  }

  const slug = pathname.slice(prefix.length)
  return slug.length > 0 ? slug : undefined
}

const isGameStateLike = (value: unknown): value is GameState => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<GameState>
  return (
    typeof candidate.started === 'boolean' &&
    Array.isArray(candidate.players) &&
    typeof candidate.currentPlayerIndex === 'number' &&
    typeof candidate.turn === 'number' &&
    Array.isArray(candidate.galaxy) &&
    Boolean(candidate.turnResolution) &&
    typeof candidate.turnResolution?.active === 'boolean'
  )
}

const isVoyageHomeStateLike = (value: unknown): value is VoyageHomeState => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<VoyageHomeState>
  return (
    typeof candidate.started === 'boolean' &&
    typeof candidate.turn === 'number' &&
    typeof candidate.round === 'number' &&
    Array.isArray(candidate.players) &&
    typeof candidate.currentPlayerIndex === 'number' &&
    typeof candidate.targetLeagues === 'number'
  )
}

const buildDefaultHotseatNames = (count: number): string =>
  Array.from({ length: count }, (_, index) => `Capt${index + 1}`).join(', ')

const logAutofillDebug = (...args: unknown[]) => {
  if (import.meta.env.DEV) {
    console.debug(...args)
  }
}

const logPresenceDebug = (...args: unknown[]) => {
  if (import.meta.env.DEV) {
    console.debug(...args)
  }
}

function App() {
  const {
    isAuthenticated,
    isLoading: isAuthLoading,
    user,
    getAccessTokenSilently,
  } = useAuth0()
  const navigate = useNavigate()
  const location = useLocation()
  const pathname = getNormalizedPathname(location.pathname)
  const isSpaceRaceHowToPlayPath = pathname === `/games/${SPACE_RACE_GAME.slug}/how-to-play`
  const isVoyageHomeHowToPlayPath = pathname === '/games/voyage-home/how-to-play'
  const isMythicRevealHowToPlayPath = pathname === '/games/mythic-reveal/how-to-play'
  const isOdysseyLorePath = pathname === '/odyssey'
  const isTheOdysseyPath = pathname === '/the-odyssey'
  const isApologoiPath = pathname === '/odyssey/apologoi'
  const isLotusEatersPath = pathname === '/odyssey/lotus-eaters'
  const isCyclopsPolyphemusPath = pathname === '/odyssey/cyclops-polyphemus'
  const isAeolusAndWindsPath = pathname === '/odyssey/aeolus-and-the-winds'
  const isLaestrygoniansPath = pathname === '/odyssey/laestrygonians'
  const isCircesIslandPath = pathname === '/odyssey/circes-island'
  const isUnderworldTiresiasPath = pathname === '/odyssey/underworld-tiresias'
  const isSirensScyllaCharybdisPath = pathname === '/odyssey/sirens-scylla-charybdis'
  const isReturnToIthacaPath = pathname === '/odyssey/return-to-ithaca'
  const isHowToPlayPath = pathname === '/how-to-play'
  const opponentBioSlug = getOpponentBioSlug(pathname)
  const gameSlugFromPath = getGameSlugFromPath(pathname)
  const persistedLauncherState = useMemo(() => loadHomeLaunchState(), [])
  const [state, dispatch] = useReducer(gameReducer, initialGameState)
  const [voyageState, voyageDispatch] = useReducer(voyageHomeReducer, initialVoyageHomeState)
  const [mythicState, mythicDispatch] = useReducer(mythicRevealReducer, initialMythicRevealState)
  const [selectedGameSlug, setSelectedGameSlug] = useState<string>(persistedLauncherState.selectedGameSlug)
  const [mode, setMode] = useState<GameMode>(persistedLauncherState.mode)
  const [homeStartMode, setHomeStartMode] = useState<HomeStartMode>(persistedLauncherState.homeStartMode)
  const [difficulty, setDifficulty] = useState<Difficulty>(persistedLauncherState.difficulty)
  const [humanName, setHumanName] = useState(persistedLauncherState.humanName)
  const [aiCount, setAiCount] = useState(persistedLauncherState.aiCount)
  const [hotseatCount, setHotseatCount] = useState(persistedLauncherState.hotseatCount)
  const [hotseatNames, setHotseatNames] = useState(persistedLauncherState.hotseatNames)
  const [mythicAiProfile, setMythicAiProfile] = useState<MythicRevealAiProfile>('circe')
  const [debugEnabled, setDebugEnabled] = useState(false)
  const [animationEnabled, setAnimationEnabled] = useState(true)
  const [draftAllocation, setDraftAllocation] = useState<Allocation>(emptyAllocation())
  const [showDebrief, setShowDebrief] = useState(false)
  const [singlePlayerAiTurnGate, setSinglePlayerAiTurnGate] = useState(false)
  const [singlePlayerAutoContinueAiTurns, setSinglePlayerAutoContinueAiTurns] = useState(false)
  const [playbackStage, setPlaybackStage] = useState<TurnResolutionPlaybackStage>('idle')
  const [showResolveAnimation, setShowResolveAnimation] = useState(false)
  const [resolveAnimationVariant, setResolveAnimationVariant] = useState<ResolveAnimationVariant>('rolling')
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [showHumanWinCelebration, setShowHumanWinCelebration] = useState(false)
  const [showVoyageWinCelebration, setShowVoyageWinCelebration] = useState(false)
  const [showMythicWinCelebration, setShowMythicWinCelebration] = useState(false)
  const [onlineSessionId, setOnlineSessionId] = useState<string | null>(null)
  const [onlineJoinSessionId, setOnlineJoinSessionId] = useState('')
  const [onlineSnapshot, setOnlineSnapshot] = useState<SessionSnapshot | null>(null)
  const [onlineStatusMessage, setOnlineStatusMessage] = useState<string | null>(null)
  const [onlineError, setOnlineError] = useState<string | null>(null)
  const [homeModeHint, setHomeModeHint] = useState<string | null>(null)
  const [matchStartState, setMatchStartState] = useState<MatchStartState>('IDLE')
  const [quickOnlineFlowActive, setQuickOnlineFlowActive] = useState(false)
  const [onlineWaitState, setOnlineWaitState] = useState<OnlineWaitState>('IDLE')
  const [onlinePrimaryTimerExpiresAt, setOnlinePrimaryTimerExpiresAt] = useState<number | null>(null)
  const [onlineDecisionTimerExpiresAt, setOnlineDecisionTimerExpiresAt] = useState<number | null>(null)
  const [onlineSubmitting, setOnlineSubmitting] = useState(false)
  const [onlineLifecycleSubmitting, setOnlineLifecycleSubmitting] = useState(false)
  const [hybridSlotPlan] = useState<HybridSeatMode[]>(['auto', 'auto', 'auto'])
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null)
  const [presenceSnapshot, setPresenceSnapshot] = useState<PresenceSnapshotPayload | null>(null)
  const [isVoyageAiThinking, setIsVoyageAiThinking] = useState(false)
  const [isVoyageRollAnimating, setIsVoyageRollAnimating] = useState(false)
  const [isMythicRollAnimating, setIsMythicRollAnimating] = useState(false)
  const [mythicRollAnimationPlayerName, setMythicRollAnimationPlayerName] = useState<string | undefined>(undefined)
  const [mythicRollAnimationDieColor, setMythicRollAnimationDieColor] = useState<'blue' | 'green'>('blue')
  const [mythicSabotageHitTargetFace, setMythicSabotageHitTargetFace] = useState<number | null>(null)
  const [mythicSabotageHitPlayerId, setMythicSabotageHitPlayerId] = useState<string | null>(null)
  const [mythicSabotageHitToken, setMythicSabotageHitToken] = useState(0)
  const [homeNavOpen, setHomeNavOpen] = useState(false)
  const [voyageRollAnimationPlayerName, setVoyageRollAnimationPlayerName] = useState<string | undefined>(undefined)
  const [voyageRollAnimationPlayerId, setVoyageRollAnimationPlayerId] = useState<string | undefined>(undefined)
  const [voyageRollAnimationDieColor, setVoyageRollAnimationDieColor] = useState<VoyageRollDieColor>('blue')
  const [isVoyageShipwreckAnimating, setIsVoyageShipwreckAnimating] = useState(false)
  const [voyageShipwreckPlayerName, setVoyageShipwreckPlayerName] = useState<string | undefined>(undefined)
  const [voyageAiTurnGate, setVoyageAiTurnGate] = useState(false)
  const [voyageAutoPlayAiTurns, setVoyageAutoPlayAiTurns] = useState(false)
  const [isMythicAiThinking, setIsMythicAiThinking] = useState(false)

  const auth0Audience = useMemo(() => {
    try {
      return getAuth0EnvConfig().audience
    } catch {
      return undefined
    }
  }, [])

  const unifiedPlayFeatureFlags = useMemo(() => getUnifiedPlayFeatureFlags(), [])

  const getApiAccessToken = useCallback(async () => {
    const token = await getAccessTokenSilently(
      auth0Audience
        ? {
            authorizationParams: {
              audience: auth0Audience,
            },
          }
        : undefined,
    )

    return token
  }, [getAccessTokenSilently, auth0Audience])

  const resolutionTimersRef = useRef<number[]>([])
  const voyageRollTimersRef = useRef<number[]>([])
  const mythicRollTimersRef = useRef<number[]>([])
  const mythicSabotageHitTimerRef = useRef<number | null>(null)
  const voyageShipwreckTimerRef = useRef<number | null>(null)
  const celebrationTimerRef = useRef<number | null>(null)
  const voyageCelebrationTimerRef = useRef<number | null>(null)
  const mythicCelebrationTimerRef = useRef<number | null>(null)
  const mythicRollAnimationActiveRef = useRef(false)
  const onlineRealtimeRef = useRef<SessionRealtimeController | null>(null)
  const onlineSessionGuardRef = useRef<string | null>(null)
  const onlineLobbyBootstrappingRef = useRef(false)
  const matchStartStateRef = useRef<MatchStartState>('IDLE')
  const hotseatCountInitializedRef = useRef(false)
  const lastVoyageTurnRef = useRef<{ turn: number; playerId?: string } | null>(null)
  const lastVoyageShipwreckKeyRef = useRef<string | null>(null)
  const voyageLobbyOpenedTrackedRef = useRef(false)
  const voyageStartClickedAtRef = useRef<number | null>(null)
  const lastHandledMythicLogIdRef = useRef<string | null>(null)
  const [helpOpen, setHelpOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') {
      return false
    }

    return window.localStorage.getItem(HELP_STORAGE_KEY) === 'true'
  })

  const authoritativeState =
    onlineSnapshot?.gameSlug === 'space-race' && isGameStateLike(onlineSnapshot.gameState)
      ? onlineSnapshot.gameState
      : state
  const authoritativeVoyageState =
    onlineSnapshot?.gameSlug === 'voyage-home' && isVoyageHomeStateLike(onlineSnapshot.gameState)
      ? onlineSnapshot.gameState
      : voyageState
  const selectedGame = findGameBySlug(selectedGameSlug) ?? SPACE_RACE_GAME
  const routedGame = gameSlugFromPath ? findGameBySlug(gameSlugFromPath) : undefined
  const isSpaceRaceRoute = gameSlugFromPath === SPACE_RACE_GAME.slug
  const isVoyageHomeRoute = gameSlugFromPath === 'voyage-home'
  const isMythicRevealRoute = gameSlugFromPath === 'mythic-reveal'
  const onlineModeAllowedForSelectedGame =
    selectedGame.slug === SPACE_RACE_GAME.slug || selectedGame.slug === 'voyage-home'
  const hotseatModeAllowedForSelectedGame = selectedGame.slug !== 'mythic-reveal'
  const authoritativeMythicState = mythicState
  const mythicCurrentPlayer =
    authoritativeMythicState.started ? getMythicCurrentPlayer(authoritativeMythicState) : undefined
  const isOnlineMode = Boolean(onlineSessionId)
  const currentPlayer = authoritativeState.players[authoritativeState.currentPlayerIndex]
  const voyageCurrentPlayer =
    authoritativeVoyageState.players[authoritativeVoyageState.currentPlayerIndex]
  const resolveStageDelay = prefersReducedMotion ? REDUCED_MOTION_STAGE_DELAY_MS : RESOLVE_STAGE_DELAY_MS
  const aiThinkDelay = prefersReducedMotion ? REDUCED_MOTION_AI_DELAY_MS : AI_THINK_DELAY_MS
  const isResolving = authoritativeState.turnResolution.active || onlineSubmitting
  const resolvingMessage =
    playbackStage === 'move'
      ? 'Resolving move rolls...'
      : playbackStage === 'claim'
        ? 'Resolving claim rolls...'
        : playbackStage === 'sabotage'
          ? 'Resolving sabotage rolls...'
          : playbackStage === 'post'
            ? 'Applying post effects...'
            : authoritativeState.turnResolution.message

  const trackUnifiedPlayEvent = useCallback((eventName: string, payload: Record<string, unknown> = {}) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('diceodyssey:telemetry', {
          detail: {
            eventName,
            ...payload,
            at: new Date().toISOString(),
          },
        }),
      )
    }

    if (import.meta.env.DEV) {
      console.info('[telemetry]', eventName, payload)
    }
  }, [])

  const setMatchStartStateTracked = useCallback(
    (next: MatchStartState, payload: Record<string, unknown> = {}) => {
      const previous = matchStartStateRef.current
      if (previous !== next) {
        trackUnifiedPlayEvent('match_start_state_changed', {
          fromState: previous,
          toState: next,
          ...payload,
        })
      }

      matchStartStateRef.current = next
      setMatchStartState(next)
    },
    [trackUnifiedPlayEvent],
  )

  useEffect(() => {
    matchStartStateRef.current = matchStartState
  }, [matchStartState])

  const clearResolutionTimers = useCallback(() => {
    resolutionTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    resolutionTimersRef.current = []
  }, [])

  useEffect(() => {
    const opponentCharacter = opponentBioSlug ? findAICharacterBySlug(opponentBioSlug) : undefined
    const gameSlug = getGameSlugFromPath(pathname)
    const game = gameSlug ? findGameBySlug(gameSlug) : undefined

    const seo: SeoMeta = (() => {
      if (pathname === '/about') {
        return {
          title: 'About Dice Odysseys | Company and Platform Overview',
          description:
            'Learn about Dice Odysseys, the team behind it, and the multi-game platform roadmap.',
          path: '/about',
        }
      }

      if (isSpaceRaceHowToPlayPath) {
        return {
          title: 'How to Play Space Race | Dice Odysseys',
          description:
            'Learn Space Race rules, turn flow, actions, scoring, and strategy basics with the complete How to Play guide.',
          path: `/games/${SPACE_RACE_GAME.slug}/how-to-play`,
        }
      }

      if (isHowToPlayPath) {
        return {
          title: 'How to Play | Dice Odysseys',
          description:
            'Learn Dice Odysseys basics and access game-specific guides for Space Race, Voyage Home, and Mythic Reveal.',
          path: '/how-to-play',
        }
      }

      if (isVoyageHomeHowToPlayPath) {
        return {
          title: 'How to Play Voyage Home | Dice Odysseys',
          description:
            'Learn Voyage Home rules, curse flow, turn strategy, and sudden-death tie handling in the complete How to Play guide.',
          path: '/games/voyage-home/how-to-play',
        }
      }

      if (isMythicRevealHowToPlayPath) {
        return {
          title: 'How to Play Mythic Reveal | Dice Odysseys',
          description:
            'Learn Mythic Reveal rules, one-reveal turns, sabotage timing, and prophecy race strategy in the complete guide.',
          path: '/games/mythic-reveal/how-to-play',
        }
      }

      if (isOdysseyLorePath) {
        return {
          title: 'Odyssey Lore | Dice Odysseys',
          description:
            'Browse every Odyssey lore chapter, from the Apologoi through the return to Ithaca, in one structured guide index.',
          path: '/odyssey',
        }
      }

      if (isTheOdysseyPath) {
        return {
          title: 'The Odyssey: Summary, Themes & Legacy | Dice Odysseys',
          description:
            "Explore Homer's Odyssey with a clear plot summary, guide to Odysseus, Penelope and Telemachus, major themes, symbols, adventures and literary legacy.",
          path: '/the-odyssey',
          imagePath: '/assets/odyssey/epic.jpg',
        }
      }

      if (isApologoiPath) {
        return {
          title: 'What Are the Apologoi? | Dice Odysseys',
          description:
            'A quick introduction to Odysseus\' storytelling session with the Phaeacians and why the Apologoi are the heart of the Odyssey.',
          path: '/odyssey/apologoi',
        }
      }

      if (isLotusEatersPath) {
        return {
          title: 'Lotus-Eaters | Dice Odysseys',
          description:
            'Explore the Lotus-Eaters episode from the Odyssey and why it remains a timeless warning about distraction and complacency.',
          path: '/odyssey/lotus-eaters',
        }
      }

      if (isCyclopsPolyphemusPath) {
        return {
          title: 'Cyclops (Polyphemus) | Dice Odysseys',
          description:
            'Explore the Cyclops episode in the Odyssey, from the Nobody ruse to the warning about hubris, pride, and consequence.',
          path: '/odyssey/cyclops-polyphemus',
        }
      }

      if (isAeolusAndWindsPath) {
        return {
          title: 'Aeolus & the Winds | Dice Odysseys',
          description:
            'Explore Aeolus\' bag of winds episode and its warning about suspicion, curiosity, and self-sabotage on the road home.',
          path: '/odyssey/aeolus-and-the-winds',
        }
      }

      if (isLaestrygoniansPath) {
        return {
          title: 'Laestrygonians | Dice Odysseys',
          description:
            'Explore the Laestrygonians episode and its warning about survival when overwhelming odds erase nearly everything at once.',
          path: '/odyssey/laestrygonians',
        }
      }

      if (isCircesIslandPath) {
        return {
          title: "Circe's Island | Dice Odysseys",
          description:
            'Explore Circe\'s transformation magic, Odysseus\' resistance, and the warning about enchantment\'s double edge.',
          path: '/odyssey/circes-island',
        }
      }

      if (isUnderworldTiresiasPath) {
        return {
          title: 'Underworld (Tiresias) | Dice Odysseys',
          description:
            'Explore Odysseus\' descent to the Underworld and Tiresias\' prophecies about fate, sacrifice, and the limits of knowledge.',
          path: '/odyssey/underworld-tiresias',
        }
      }

      if (isSirensScyllaCharybdisPath) {
        return {
          title: 'Sirens & Scylla/Charybdis | Dice Odysseys',
          description:
            'Explore the Sirens, Scylla, and Charybdis episodes as a warning about deadly temptations and impossible choices at sea.',
          path: '/odyssey/sirens-scylla-charybdis',
        }
      }

      if (isReturnToIthacaPath) {
        return {
          title: 'Return to Ithaca | Dice Odysseys',
          description:
            'Explore the Odyssey\'s homecoming finale: Odysseus\' return, the suitors\' defeat, and the restoration of order in Ithaca.',
          path: '/odyssey/return-to-ithaca',
        }
      }

      if (pathname === '/opponents') {
        return {
          title: 'Opponents | Dice Odysseys',
          description:
            'Meet the legendary rival captains in Dice Odysseys and learn their play styles, strengths, and tactical pressure patterns.',
          path: '/opponents',
        }
      }

      if (pathname === '/contact') {
        return {
          title: 'Contact | Dice Odysseys',
          description:
            'Contact the Dice Odysseys team for questions, support, feedback, and partnership inquiries.',
          path: '/contact',
        }
      }

      if (pathname === '/faq') {
        return {
          title: 'FAQ | Dice Odysseys',
          description:
            'Get quick answers to common Dice Odysseys questions, including gameplay, online matches, and tech stack details.',
          path: '/faq',
        }
      }

      if (pathname === '/legal') {
        return {
          title: 'Legal | Dice Odysseys',
          description:
            'Read the Dice Odysseys legal policies including Privacy Policy, Terms of Service, Cookie Policy, and DMCA information.',
          path: '/legal',
        }
      }

      if (pathname === '/profile') {
        return {
          title: 'Profile | Dice Odysseys',
          description: 'Manage your Dice Odysseys player profile settings and preferences.',
          path: '/profile',
          robots: 'noindex,nofollow',
        }
      }

      if (gameSlug === SPACE_RACE_GAME.slug) {
        return {
          title: 'Space Race | Dice Odysseys',
          description:
            'Play Space Race, the current Dice Odysseys game mode: allocate dice to move, claim, and sabotage in solo and online matches.',
          path: `/games/${SPACE_RACE_GAME.slug}`,
        }
      }

      if (gameSlug === 'voyage-home') {
        return {
          title: 'Voyage Home | Dice Odysseys',
          description:
            `Play Voyage Home: a risk-driven sea race where captains roll, hold, and curse leaders to reach ${DEFAULT_TARGET_LEAGUES} leagues first.`,
          path: '/games/voyage-home',
        }
      }

      if (gameSlug === 'mythic-reveal') {
        return {
          title: 'Mythic Reveal | Dice Odysseys',
          description:
            'Play Mythic Reveal: roll, uncover prophecy sections, and sabotage rival progress in a fast two-player duel versus AI.',
          path: '/games/mythic-reveal',
        }
      }

      if (gameSlug && !game) {
        return {
          title: 'Game Not Found | Dice Odysseys',
          description: 'The requested game could not be found in Dice Odysseys.',
          path: '/',
          robots: 'noindex,nofollow',
        }
      }

      if (gameSlug && game?.status === 'coming-soon') {
        return {
          title: `${game.name} (Coming Soon) | Dice Odysseys`,
          description: `${game.name} is an upcoming game in Dice Odysseys.`,
          path: `/games/${game.slug}`,
          robots: 'noindex,nofollow',
        }
      }

      if (opponentBioSlug) {
        if (!opponentCharacter) {
          return {
            title: 'Opponent Not Found | Dice Odysseys',
            description: 'The requested opponent profile could not be found in Dice Odysseys.',
            path: '/opponents',
            robots: 'noindex,nofollow',
          }
        }

        return {
          title: `${opponentCharacter.fullName} | Opponent Bio | Dice Odysseys`,
          description: opponentCharacter.longDescription,
          path: `/opponents/${opponentCharacter.slug}`,
          imagePath: opponentCharacter.thumbnailSrc,
        }
      }

      return {
        title: 'Dice Odysseys | Turn-Based Strategy Dice Game',
        description:
          'Dice Odysseys is a turn-based strategy game where you allocate dice to move, claim rewards, and sabotage rivals in solo and online multiplayer matches.',
        path: '/',
      }
    })()

    const canonicalUrl = buildAbsoluteUrl(seo.path)
    const socialImage = buildAbsoluteImageUrl(seo.imagePath)
    const robots = seo.robots ?? 'index,follow'

    document.title = seo.title

    upsertMetaTag('name', 'description', seo.description)
    upsertMetaTag('name', 'robots', robots)
    upsertCanonicalLink(canonicalUrl)

    upsertMetaTag('property', 'og:type', isTheOdysseyPath ? 'article' : 'website')
    upsertMetaTag('property', 'og:site_name', 'Dice Odysseys')
    upsertMetaTag('property', 'og:title', seo.title)
    upsertMetaTag('property', 'og:description', seo.description)
    upsertMetaTag('property', 'og:url', canonicalUrl)
    upsertMetaTag('property', 'og:image', socialImage)

    upsertMetaTag('name', 'twitter:card', 'summary_large_image')
    upsertMetaTag('name', 'twitter:title', seo.title)
    upsertMetaTag('name', 'twitter:description', seo.description)
    upsertMetaTag('name', 'twitter:image', socialImage)

    upsertJsonLdScript('website', {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Dice Odysseys',
      url: SITE_ORIGIN,
      description:
        'Dice Odysseys is a turn-based strategy game where you allocate dice to move, claim rewards, and sabotage rivals in solo and online multiplayer matches.',
      publisher: {
        '@type': 'Organization',
        name: 'AI Sure Tech',
        url: 'https://aisuretech.com/',
      },
      inLanguage: 'en',
    })

    upsertJsonLdScript(
      'videogame',
      pathname === '/' || gameSlug === SPACE_RACE_GAME.slug || gameSlug === 'voyage-home' || gameSlug === 'mythic-reveal'
        ? {
            '@context': 'https://schema.org',
            '@type': 'VideoGame',
            name:
              gameSlug === SPACE_RACE_GAME.slug
                ? 'Space Race'
                : gameSlug === 'voyage-home'
                  ? 'Voyage Home'
                  : gameSlug === 'mythic-reveal'
                    ? 'Mythic Reveal'
                  : 'Dice Odysseys',
            url: SITE_ORIGIN,
            image: socialImage,
            description: seo.description,
            genre: ['Strategy', 'Turn-based Strategy'],
            gamePlatform: ['Web Browser'],
            operatingSystem: 'Any',
            applicationCategory: 'Game',
            publisher: {
              '@type': 'Organization',
              name: 'AI Sure Tech',
              url: 'https://aisuretech.com/',
              logo: {
                '@type': 'ImageObject',
                url: buildAbsoluteImageUrl(),
              },
            },
            datePublished: '2026-07-21',
            dateModified: '2026-07-21',
            inLanguage: 'en',
          }
        : null,
    )

    upsertJsonLdScript(
      'faqpage',
      pathname === '/faq'
        ? {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQ_ITEMS.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer,
              },
            })),
          }
        : null,
    )

    upsertJsonLdScript(
      'article',
      isTheOdysseyPath
        ? {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: 'The Odyssey: A Journey Home and a Foundation of Western Literature',
            description: seo.description,
            image: socialImage,
            mainEntityOfPage: canonicalUrl,
            author: {
              '@type': 'Organization',
              name: 'Dice Odysseys',
            },
            publisher: {
              '@type': 'Organization',
              name: 'AI Sure Tech',
              url: 'https://aisuretech.com/',
            },
            inLanguage: 'en',
          }
        : null,
    )

    const breadcrumbEntries: Array<{ name: string; path: string }> = (() => {
      if (pathname === '/about') {
        return [
          { name: 'Home', path: '/' },
          { name: 'About', path: '/about' },
        ]
      }

      if (isSpaceRaceHowToPlayPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Space Race', path: `/games/${SPACE_RACE_GAME.slug}` },
          { name: 'How to Play', path: `/games/${SPACE_RACE_GAME.slug}/how-to-play` },
        ]
      }

      if (isHowToPlayPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'How to Play', path: '/how-to-play' },
        ]
      }

      if (isVoyageHomeHowToPlayPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Voyage Home', path: '/games/voyage-home' },
          { name: 'How to Play', path: '/games/voyage-home/how-to-play' },
        ]
      }

      if (isMythicRevealHowToPlayPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Mythic Reveal', path: '/games/mythic-reveal' },
          { name: 'How to Play', path: '/games/mythic-reveal/how-to-play' },
        ]
      }

      if (isOdysseyLorePath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
        ]
      }

      if (isTheOdysseyPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'The Odyssey', path: '/the-odyssey' },
        ]
      }

      if (isApologoiPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'What Are the Apologoi?', path: '/odyssey/apologoi' },
        ]
      }

      if (isLotusEatersPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Lotus-Eaters', path: '/odyssey/lotus-eaters' },
        ]
      }

      if (isCyclopsPolyphemusPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Cyclops (Polyphemus)', path: '/odyssey/cyclops-polyphemus' },
        ]
      }

      if (isAeolusAndWindsPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Aeolus & the Winds', path: '/odyssey/aeolus-and-the-winds' },
        ]
      }

      if (isLaestrygoniansPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Laestrygonians', path: '/odyssey/laestrygonians' },
        ]
      }

      if (isCircesIslandPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: "Circe's Island", path: '/odyssey/circes-island' },
        ]
      }

      if (isUnderworldTiresiasPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Underworld (Tiresias)', path: '/odyssey/underworld-tiresias' },
        ]
      }

      if (isSirensScyllaCharybdisPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Sirens & Scylla/Charybdis', path: '/odyssey/sirens-scylla-charybdis' },
        ]
      }

      if (isReturnToIthacaPath) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Odyssey Lore', path: '/odyssey' },
          { name: 'Return to Ithaca', path: '/odyssey/return-to-ithaca' },
        ]
      }

      if (pathname === '/opponents') {
        return [
          { name: 'Home', path: '/' },
          { name: 'Opponents', path: '/opponents' },
        ]
      }

      if (pathname === '/contact') {
        return [
          { name: 'Home', path: '/' },
          { name: 'Contact', path: '/contact' },
        ]
      }

      if (pathname === '/faq') {
        return [
          { name: 'Home', path: '/' },
          { name: 'FAQ', path: '/faq' },
        ]
      }

      if (pathname === '/legal') {
        return [
          { name: 'Home', path: '/' },
          { name: 'Legal', path: '/legal' },
        ]
      }

      if (opponentBioSlug && opponentCharacter) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Opponents', path: '/opponents' },
          { name: opponentCharacter.fullName, path: `/opponents/${opponentCharacter.slug}` },
        ]
      }

      if (pathname === '/') {
        return [{ name: 'Home', path: '/' }]
      }

      if (gameSlug === SPACE_RACE_GAME.slug) {
        return [
          { name: 'Home', path: '/' },
          { name: 'Space Race', path: `/games/${SPACE_RACE_GAME.slug}` },
        ]
      }

      if (gameSlug === 'voyage-home') {
        return [
          { name: 'Home', path: '/' },
          { name: 'Voyage Home', path: '/games/voyage-home' },
        ]
      }

      if (gameSlug === 'mythic-reveal') {
        return [
          { name: 'Home', path: '/' },
          { name: 'Mythic Reveal', path: '/games/mythic-reveal' },
        ]
      }

      return []
    })()

    upsertJsonLdScript(
      'breadcrumbs',
      breadcrumbEntries.length > 0
        ? {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: breadcrumbEntries.map((entry, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: entry.name,
              item: buildAbsoluteUrl(entry.path),
            })),
          }
        : null,
    )
  }, [isSpaceRaceHowToPlayPath, isVoyageHomeHowToPlayPath, isMythicRevealHowToPlayPath, isOdysseyLorePath, isTheOdysseyPath, isApologoiPath, isLotusEatersPath, isCyclopsPolyphemusPath, isAeolusAndWindsPath, isLaestrygoniansPath, isCircesIslandPath, isUnderworldTiresiasPath, isSirensScyllaCharybdisPath, isReturnToIthacaPath, isHowToPlayPath, pathname, opponentBioSlug])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDraftAllocation(emptyAllocation())
    }, 0)

    return () => window.clearTimeout(timer)
  }, [authoritativeState.currentPlayerIndex, authoritativeState.started])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return
    }

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setPrefersReducedMotion(media.matches)
    update()

    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    return () => clearResolutionTimers()
  }, [clearResolutionTimers])

  useEffect(() => {
    return () => {
      voyageRollTimersRef.current.forEach((timer) => window.clearTimeout(timer))
      voyageRollTimersRef.current = []

      mythicRollTimersRef.current.forEach((timer) => window.clearTimeout(timer))
      mythicRollTimersRef.current = []
      mythicRollAnimationActiveRef.current = false

      if (mythicSabotageHitTimerRef.current !== null) {
        window.clearTimeout(mythicSabotageHitTimerRef.current)
        mythicSabotageHitTimerRef.current = null
      }

      if (voyageShipwreckTimerRef.current !== null) {
        window.clearTimeout(voyageShipwreckTimerRef.current)
        voyageShipwreckTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!isVoyageHomeRoute || isVoyageRollAnimating || !voyageState.lastRoll?.busted) {
      return
    }

    const marker = `${voyageState.lastRoll.playerId}:${voyageState.turn}:${voyageState.round}:${voyageState.log[0]?.id ?? 'none'}`
    if (lastVoyageShipwreckKeyRef.current === marker) {
      return
    }

    lastVoyageShipwreckKeyRef.current = marker

    const bustedPlayer = voyageState.players.find((player) => player.id === voyageState.lastRoll?.playerId)
    setVoyageShipwreckPlayerName(bustedPlayer?.name ?? 'Captain')
    setIsVoyageShipwreckAnimating(true)

    if (voyageShipwreckTimerRef.current !== null) {
      window.clearTimeout(voyageShipwreckTimerRef.current)
      voyageShipwreckTimerRef.current = null
    }

    const revealMs = prefersReducedMotion ? Math.floor(VOYAGE_SHIPWRECK_REVEAL_MS / 2) : VOYAGE_SHIPWRECK_REVEAL_MS
    voyageShipwreckTimerRef.current = window.setTimeout(() => {
      setIsVoyageShipwreckAnimating(false)
      setVoyageShipwreckPlayerName(undefined)
      voyageShipwreckTimerRef.current = null
    }, revealMs)
  }, [
    isVoyageHomeRoute,
    isVoyageRollAnimating,
    prefersReducedMotion,
    voyageState.lastRoll,
    voyageState.log,
    voyageState.players,
    voyageState.round,
    voyageState.turn,
  ])

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current)
        celebrationTimerRef.current = null
      }

      if (voyageCelebrationTimerRef.current !== null) {
        window.clearTimeout(voyageCelebrationTimerRef.current)
        voyageCelebrationTimerRef.current = null
      }

      if (mythicCelebrationTimerRef.current !== null) {
        window.clearTimeout(mythicCelebrationTimerRef.current)
        mythicCelebrationTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    window.localStorage.setItem(HELP_STORAGE_KEY, String(helpOpen))
  }, [helpOpen])

  useEffect(() => {
    saveHomeLaunchState({
      selectedGameSlug,
      homeStartMode,
      mode,
      difficulty,
      humanName,
      aiCount,
      hotseatCount,
      hotseatNames,
    })
  }, [selectedGameSlug, homeStartMode, mode, difficulty, humanName, aiCount, hotseatCount, hotseatNames])

  useEffect(() => {
    if (pathname === '/' && selectedGameSlug === 'voyage-home') {
      if (!voyageLobbyOpenedTrackedRef.current) {
        trackUnifiedPlayEvent('voyage_home_lobby_opened', {
          homeStartMode,
          mode,
        })
        voyageLobbyOpenedTrackedRef.current = true
      }
      return
    }

    voyageLobbyOpenedTrackedRef.current = false
  }, [homeStartMode, mode, pathname, selectedGameSlug, trackUnifiedPlayEvent])

  useEffect(() => {
    if (selectedGame.slug !== 'mythic-reveal') {
      return
    }

    if (homeStartMode !== 'INSTANT' || mode !== 'single') {
      setHomeStartMode('INSTANT')
      setMode('single')
      setHomeModeHint('Mythic Reveal currently supports Instant Adventure only.')
    }
  }, [homeStartMode, mode, selectedGame.slug])

  useEffect(() => {
    if (!hotseatCountInitializedRef.current) {
      hotseatCountInitializedRef.current = true
      return
    }

    setHotseatNames(buildDefaultHotseatNames(hotseatCount))
  }, [hotseatCount])

  useEffect(() => {
    if (authoritativeState.winnerId) {
      const timer = window.setTimeout(() => {
        setShowDebrief(true)
      }, 0)

      return () => window.clearTimeout(timer)
    }
  }, [authoritativeState.winnerId])

  useEffect(() => {
    if (!authoritativeState.started || typeof window === 'undefined') {
      return
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [authoritativeState.started])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    if (!animationEnabled && !authoritativeState.animationEnabled) {
      return
    }

    void preloadDiceAnimationAssets()
  }, [animationEnabled, authoritativeState.animationEnabled])

  const winnerName = useMemo(
    () => authoritativeState.players.find((player) => player.id === authoritativeState.winnerId)?.name,
    [authoritativeState.players, authoritativeState.winnerId],
  )

  const winnerPlayer = useMemo(
    () => authoritativeState.players.find((player) => player.id === authoritativeState.winnerId),
    [authoritativeState.players, authoritativeState.winnerId],
  )

  const voyageWinnerPlayer = useMemo(
    () => authoritativeVoyageState.players.find((player) => player.id === authoritativeVoyageState.winnerId),
    [authoritativeVoyageState.players, authoritativeVoyageState.winnerId],
  )

  const mythicWinnerPlayer = useMemo(
    () => authoritativeMythicState.players.find((player) => player.id === authoritativeMythicState.winnerId),
    [authoritativeMythicState.players, authoritativeMythicState.winnerId],
  )

  useEffect(() => {
    if (!voyageState.winnerId) {
      return
    }

    trackUnifiedPlayEvent('voyage_home_match_finished', {
      winnerId: voyageState.winnerId,
      rounds: voyageState.round,
      turns: voyageState.turn,
      suddenDeath: voyageState.suddenDeath.active,
    })
  }, [trackUnifiedPlayEvent, voyageState.round, voyageState.suddenDeath.active, voyageState.turn, voyageState.winnerId])

  useEffect(() => {
    if (voyageStartClickedAtRef.current === null || !voyageState.lastRoll) {
      return
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const durationMs = Math.max(0, Math.round(now - voyageStartClickedAtRef.current))

    trackUnifiedPlayEvent('voyage_home_first_roll_resolved', {
      durationMs,
      rollValue: voyageState.lastRoll.value,
      busted: voyageState.lastRoll.busted,
      wasCurseStartRoll: voyageState.lastRoll.wasCurseStartRoll,
    })

    voyageStartClickedAtRef.current = null
  }, [trackUnifiedPlayEvent, voyageState.lastRoll])

  const multiplayerIdentity = useMemo(
    () => mapAuthUserToMultiplayerIdentity((user ?? null) as AuthUserProfile | null),
    [user],
  )

  const multiplayerEligibility = useMemo(
    () => getMultiplayerEligibility(isAuthenticated, isAuthLoading),
    [isAuthenticated, isAuthLoading],
  )

  useEffect(() => {
    if (!isAuthenticated) {
      setProfileDisplayName(null)
      logAutofillDebug('[name-autofill] not authenticated; cleared profile display name')
      return
    }

    let cancelled = false

    void (async () => {
      try {
        const token = await getApiAccessToken()
        const response = await fetch('/api/profile', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok || cancelled) {
          if (!cancelled) {
            logAutofillDebug('[name-autofill] profile fetch not ok', { status: response.status })
          }
          return
        }

        const body = (await response.json()) as ProfileDisplayNamePayload
        const nextDisplayName = body.profile?.displayName?.trim()
        if (!cancelled) {
          setProfileDisplayName(nextDisplayName || null)
          logAutofillDebug('[name-autofill] profile display name fetched', {
            profileDisplayName: nextDisplayName || null,
          })
        }
      } catch {
        if (!cancelled) {
          setProfileDisplayName(null)
          logAutofillDebug('[name-autofill] profile fetch failed; cleared profile display name')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [getApiAccessToken, isAuthenticated])

  useEffect(() => {
    if (mode !== 'single') {
      return
    }

    const displayName = profileDisplayName?.trim()
    if (!displayName) {
      logAutofillDebug('[name-autofill] no profile display name available; keeping current single-player name')
      return
    }

    setHumanName((current) => {
      const trimmedCurrent = current.trim()
      if (trimmedCurrent && trimmedCurrent !== 'Captain') {
        logAutofillDebug('[name-autofill] preserving custom user-entered name', { current: trimmedCurrent })
        return current
      }

      logAutofillDebug('[name-autofill] applying profile display name to single-player name', {
        from: trimmedCurrent || 'Captain',
        to: displayName,
      })
      return displayName
    })
  }, [mode, profileDisplayName])

  const onlinePlayerId = useMemo(() => {
    if (!onlineSnapshot || !multiplayerIdentity) {
      return undefined
    }

    const seat = onlineSnapshot.playerSeats.find((entry) => entry.userId === multiplayerIdentity.userId)
    if (!seat) {
      return undefined
    }

    return `p${seat.seat}`
  }, [onlineSnapshot, multiplayerIdentity])

  const onlineHumanAvatarByPlayerId = useMemo(() => {
    if (!onlineSnapshot) {
      return {} as Record<string, string | undefined>
    }

    return onlineSnapshot.playerSeats.reduce<Record<string, string | undefined>>((accumulator, seat) => {
      accumulator[`p${seat.seat}`] = seat.avatarKey
      return accumulator
    }, {})
  }, [onlineSnapshot])

  const isOnlineActivePlayer = Boolean(
    isOnlineMode && onlinePlayerId && currentPlayer && currentPlayer.id === onlinePlayerId,
  )
  const isOnlineStatusWarning = Boolean(
    onlineStatusMessage &&
      (onlineStatusMessage.includes('Opponent left the match.') ||
        onlineStatusMessage.includes('Match ended because a player left.')),
  )
  const isWaitingForPlayersMessage = Boolean(
    onlineStatusMessage && onlineStatusMessage.toLowerCase().includes('waiting for players'),
  )

  const availableNowPlayers = useMemo(
    () => {
      if (presenceSnapshot?.availableNow?.length) {
        const uniquePlayers = new Map<string, (typeof presenceSnapshot.availableNow)[number]>()

        for (const entry of presenceSnapshot.availableNow) {
          if (!entry.userId) {
            continue
          }

          if (entry.status === 'In Match' || !entry.sessionId) {
            continue
          }

          if (!uniquePlayers.has(entry.userId)) {
            uniquePlayers.set(entry.userId, entry)
          }
        }

        if (presenceSnapshot.availableNow.length !== uniquePlayers.size) {
          logPresenceDebug('[presence] deduplicated availableNow entries', {
            before: presenceSnapshot.availableNow.length,
            after: uniquePlayers.size,
          })
        }

        return Array.from(uniquePlayers.values()).slice(0, 3)
      }

      const uniqueByUserId = new Map<string, {
        userId: string
        displayName: string
        avatarKey?: string
        status: 'Available' | 'In Match'
        sessionId?: string
      }>()

      ;(onlineSnapshot?.playerSeats ?? [])
        .filter((seat) => seat.connected && seat.userId !== multiplayerIdentity?.userId)
        .forEach((seat) => {
          if (!uniqueByUserId.has(seat.userId)) {
            uniqueByUserId.set(seat.userId, {
              userId: seat.userId,
              displayName: seat.displayName,
              avatarKey: seat.avatarKey ?? undefined,
              status: seat.connected ? 'Available' : 'In Match',
              sessionId: onlineSessionId ?? undefined,
            })
          }
        })

      return Array.from(uniqueByUserId.values()).slice(0, 3)
    },
    [multiplayerIdentity?.userId, onlineSessionId, onlineSnapshot, presenceSnapshot],
  )


  useEffect(() => {
    return () => {
      if (onlineRealtimeRef.current) {
        void onlineRealtimeRef.current.disconnect()
      }
    }
  }, [])

  const connectOnlineSession = useCallback(
    async (sessionId: string) => {
      if (onlineRealtimeRef.current) {
        await onlineRealtimeRef.current.disconnect()
      }

      onlineSessionGuardRef.current = sessionId

      const controller = await createSessionRealtimeController(
        sessionId,
        {
          onEvent: (event: RealtimeEvent) => {
            if (onlineSessionGuardRef.current !== sessionId) {
              return
            }

            setOnlineError(null)

            if (event.type === 'PLAYER_LEFT' && event.userId !== multiplayerIdentity?.userId) {
              setOnlineStatusMessage('Opponent left the match.')
              return
            }

            if (event.type === 'GAME_ABANDONED' && event.reason === 'leave') {
              setOnlineStatusMessage('Match ended because a player left.')
              setShowDebrief(true)
            }
          },
          onSnapshot: (snapshot) => {
            if (onlineSessionGuardRef.current !== sessionId) {
              return
            }

            setOnlineSnapshot(snapshot)
            setOnlineStatusMessage(
              snapshot.status === 'abandoned'
                ? 'Match has been abandoned.'
                : snapshot.status === 'finished'
                  ? 'Game finished.'
                  : snapshot.gameState.started
                ? `Connected (v${snapshot.version}).`
                : 'Waiting for players...',
            )
          },
          onError: (message) => {
            if (onlineSessionGuardRef.current !== sessionId) {
              return
            }

            setOnlineError(message)
          },
        },
        {
          getAccessToken: () => getApiAccessToken(),
        },
      )

      onlineRealtimeRef.current = controller
      await controller.refreshSnapshot()
    },
    [getApiAccessToken, multiplayerIdentity?.userId],
  )

  const detachOnlineSession = useCallback(async () => {
    onlineSessionGuardRef.current = null

    if (onlineRealtimeRef.current) {
      await onlineRealtimeRef.current.disconnect()
      onlineRealtimeRef.current = null
    }

    setOnlineSnapshot(null)
    setOnlineSessionId(null)
    setOnlineJoinSessionId('')
    setOnlineSubmitting(false)
    setOnlineLifecycleSubmitting(false)
    setQuickOnlineFlowActive(false)
    setOnlineWaitState('IDLE')
    setOnlinePrimaryTimerExpiresAt(null)
    setOnlineDecisionTimerExpiresAt(null)
    setMatchStartStateTracked('IDLE')
  }, [setMatchStartStateTracked])

  const clearOnlineContextForOfflineStart = useCallback(() => {
    onlineSessionGuardRef.current = null

    if (onlineRealtimeRef.current) {
      void onlineRealtimeRef.current.disconnect()
      onlineRealtimeRef.current = null
    }

    setOnlineSnapshot(null)
    setOnlineSessionId(null)
    setOnlineJoinSessionId('')
    setOnlineSubmitting(false)
    setOnlineLifecycleSubmitting(false)
    setOnlineWaitState('IDLE')
    setOnlinePrimaryTimerExpiresAt(null)
    setOnlineDecisionTimerExpiresAt(null)
  }, [])

  const handleJoinOnlineMatch = useCallback(async () => {
    if (!multiplayerEligibility.eligible) {
      setOnlineError('Login is required before joining an online match.')
      return
    }

    const sessionId = onlineJoinSessionId.trim()
    if (!sessionId) {
      setOnlineError('Enter a session ID to join.')
      return
    }

    try {
      setOnlineError(null)
      setOnlineStatusMessage(`Joining session ${sessionId}...`)

      const token = await getApiAccessToken()
      const response = await fetch('/api/sessions/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId,
        }),
      })

      if (!response.ok) {
        throw new Error(await buildApiErrorMessage(response, 'Join failed'))
      }

      setOnlineSessionId(sessionId)
      await connectOnlineSession(sessionId)
    } catch (error) {
      setOnlineError(error instanceof Error ? error.message : 'Failed to join session.')
      setOnlineStatusMessage(null)
    }
  }, [connectOnlineSession, getApiAccessToken, multiplayerEligibility.eligible, onlineJoinSessionId])

  const refreshPresenceData = useCallback(async () => {
    if (!multiplayerEligibility.eligible) {
      return
    }

    try {
      const token = await getApiAccessToken()

      const presenceResponse = await fetch('/api/matchmaking/presence', {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      })

      if (presenceResponse.ok) {
        const presenceBody = (await presenceResponse.json()) as {
          presence?: PresenceSnapshotPayload
        }
        setPresenceSnapshot(presenceBody.presence ?? null)
      } else {
        setPresenceSnapshot(null)
      }
    } catch (error) {
      setOnlineError(error instanceof Error ? error.message : 'Failed to refresh online presence.')
    }
  }, [getApiAccessToken, multiplayerEligibility.eligible])


  useEffect(() => {
    if (!multiplayerEligibility.eligible) {
      setPresenceSnapshot(null)
      return
    }

    void refreshPresenceData()
  }, [multiplayerEligibility.eligible, refreshPresenceData])

  useEffect(() => {
    if (homeStartMode !== 'ONLINE' || !multiplayerEligibility.eligible) {
      return
    }

    void refreshPresenceData()

    const interval = window.setInterval(() => {
      void refreshPresenceData()
    }, 5000)

    return () => {
      window.clearInterval(interval)
    }
  }, [homeStartMode, multiplayerEligibility.eligible, refreshPresenceData])

  const refreshOnlineSnapshot = useCallback(async () => {
    if (!onlineRealtimeRef.current || !onlineSessionId) {
      return
    }

    try {
      await onlineRealtimeRef.current.refreshSnapshot()
      setOnlineError(null)
      setOnlineStatusMessage(`Connected to session ${onlineSessionId} (snapshot refreshed).`)
    } catch (error) {
      setOnlineError(error instanceof Error ? error.message : 'Failed to refresh online session snapshot.')
    }
  }, [onlineSessionId])

  const handleCopySessionId = useCallback(async () => {
    if (!onlineSessionId || typeof navigator === 'undefined' || !navigator.clipboard) {
      setOnlineError('Clipboard is not available in this environment.')
      return
    }

    try {
      await navigator.clipboard.writeText(onlineSessionId)
      setOnlineError(null)
      setOnlineStatusMessage(`Session ID copied: ${onlineSessionId}`)
    } catch {
      setOnlineError('Failed to copy session ID.')
    }
  }, [onlineSessionId])

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') {
      return false
    }

    return 'ontouchstart' in window || window.navigator.maxTouchPoints > 0
  }, [])

  const dndBackend = isTouchDevice ? TouchBackend : HTML5Backend
  const dndBackendOptions = isTouchDevice
    ? {
        enableMouseEvents: true,
        delayTouchStart: 0,
        ignoreContextMenu: true,
      }
    : undefined

  useEffect(() => {
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current)
      celebrationTimerRef.current = null
    }

    if (!authoritativeState.winnerId || !winnerPlayer || winnerPlayer.isAI) {
      setShowHumanWinCelebration(false)
      return
    }

    window.scrollTo({ top: 0, left: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })

    const celebrationStartDelay = prefersReducedMotion ? 0 : HUMAN_WIN_SCROLL_LEAD_MS
    celebrationTimerRef.current = window.setTimeout(() => {
      setShowHumanWinCelebration(true)

      const celebrationDuration = prefersReducedMotion ? HUMAN_WIN_REDUCED_MOTION_MS : HUMAN_WIN_CELEBRATION_MS
      celebrationTimerRef.current = window.setTimeout(() => {
        setShowHumanWinCelebration(false)
        celebrationTimerRef.current = null
      }, celebrationDuration)
    }, celebrationStartDelay)
  }, [authoritativeState.winnerId, winnerPlayer, prefersReducedMotion])

  useEffect(() => {
    if (voyageCelebrationTimerRef.current !== null) {
      window.clearTimeout(voyageCelebrationTimerRef.current)
      voyageCelebrationTimerRef.current = null
    }

    if (!authoritativeVoyageState.winnerId || !voyageWinnerPlayer) {
      setShowVoyageWinCelebration(false)
      return
    }

    window.scrollTo({ top: 0, left: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })

    const celebrationStartDelay = prefersReducedMotion ? 0 : HUMAN_WIN_SCROLL_LEAD_MS
    voyageCelebrationTimerRef.current = window.setTimeout(() => {
      setShowVoyageWinCelebration(true)

      const celebrationDuration = prefersReducedMotion ? HUMAN_WIN_REDUCED_MOTION_MS : HUMAN_WIN_CELEBRATION_MS
      voyageCelebrationTimerRef.current = window.setTimeout(() => {
        setShowVoyageWinCelebration(false)
        voyageCelebrationTimerRef.current = null
      }, celebrationDuration)
    }, celebrationStartDelay)
  }, [authoritativeVoyageState.winnerId, voyageWinnerPlayer, prefersReducedMotion])

  useEffect(() => {
    if (mythicCelebrationTimerRef.current !== null) {
      window.clearTimeout(mythicCelebrationTimerRef.current)
      mythicCelebrationTimerRef.current = null
    }

    if (!authoritativeMythicState.winnerId || !mythicWinnerPlayer) {
      setShowMythicWinCelebration(false)
      return
    }

    window.scrollTo({ top: 0, left: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })

    const celebrationStartDelay = prefersReducedMotion ? 0 : HUMAN_WIN_SCROLL_LEAD_MS
    mythicCelebrationTimerRef.current = window.setTimeout(() => {
      setShowMythicWinCelebration(true)

      const celebrationDuration = prefersReducedMotion ? HUMAN_WIN_REDUCED_MOTION_MS : HUMAN_WIN_CELEBRATION_MS
      mythicCelebrationTimerRef.current = window.setTimeout(() => {
        setShowMythicWinCelebration(false)
        mythicCelebrationTimerRef.current = null
      }, celebrationDuration)
    }, celebrationStartDelay)
  }, [authoritativeMythicState.winnerId, mythicWinnerPlayer, prefersReducedMotion])

  const currentRound = useMemo(() => {
    const playerCount = Math.max(authoritativeState.players.length, 1)
    return Math.floor((authoritativeState.turn - 1) / playerCount) + 1
  }, [authoritativeState.players.length, authoritativeState.turn])

  const postGameNarrative = useMemo(
    () =>
      buildPostGameNarrative({
        players: authoritativeState.players,
        log: authoritativeState.log,
        winnerId: authoritativeState.winnerId,
        winnerReason: authoritativeState.winnerReason,
        turn: authoritativeState.turn,
      }),
    [
      authoritativeState.players,
      authoritativeState.log,
      authoritativeState.winnerId,
      authoritativeState.winnerReason,
      authoritativeState.turn,
    ],
  )

  const activeOpponents = useMemo(
    () =>
      authoritativeState.players.reduce<ActiveOpponent[]>((collected, player) => {
        if (!player.isAI || !player.aiCharacterSlug) {
          return collected
        }

        const character = findAICharacterBySlug(player.aiCharacterSlug)
        collected.push({
          id: player.id,
          shortName: player.name,
          slug: player.aiCharacterSlug,
          fullName: character?.fullName,
        })

        return collected
      }, []),
    [authoritativeState.players],
  )

  const featuredHomeOpponent = useMemo(() => {
    if (AI_CHARACTERS.length === 0) {
      return undefined
    }

    const randomIndex = Math.floor(Math.random() * AI_CHARACTERS.length)
    return AI_CHARACTERS[randomIndex]
  }, [])

  const turnResolutionRoundRecap = useMemo(() => {
    if (authoritativeState.turnResolutionHistory.length === 0) {
      return undefined
    }

    const focusPlayer =
      authoritativeState.players.find((player) => !player.isAI) ?? authoritativeState.players[0]
    const latestFocusTurnIndex =
      focusPlayer
        ? authoritativeState.turnResolutionHistory.findIndex(
            (snapshot) => snapshot.playerId === focusPlayer.id,
          )
        : -1

    const windowedSnapshots =
      latestFocusTurnIndex >= 0
        ? authoritativeState.turnResolutionHistory.slice(0, latestFocusTurnIndex + 1)
        : authoritativeState.turnResolutionHistory.slice(0, 1)

    const chronologicalSnapshots = [...windowedSnapshots].reverse()

    const lines = chronologicalSnapshots.map((snapshot) => {
      if (snapshot.skipped) {
        return `${snapshot.playerName} skipped turn (sabotage effect).`
      }

      const moveDelta = snapshot.position.after - snapshot.position.before
      const movedBy = Math.abs(moveDelta)
      const appliedSkips = snapshot.skips.appliedToTarget?.amount ?? 0
      const targetName = snapshot.skips.appliedToTarget?.targetName

      const claimPart =
        snapshot.totals.gainedMacGuffins > 0
          ? `claim +${snapshot.totals.gainedMacGuffins} MG`
          : snapshot.claim.landedPlanetId
            ? `claim no gain on P${snapshot.claim.landedPlanetId}`
            : 'claim no target'

      const sabotagePart =
        appliedSkips > 0
          ? `sabotage ${targetName ?? 'rival'} +${appliedSkips} skip`
          : snapshot.totals.sabotage > 0
            ? 'sabotage no impact'
            : 'sabotage none'

      const movePart =
        moveDelta > 0
          ? `move forward ${movedBy}`
          : moveDelta < 0
            ? `move backward ${movedBy}`
            : 'move no change'

      return `${snapshot.playerName}: ${movePart} (${snapshot.position.before}→${snapshot.position.after}), ${claimPart}, ${sabotagePart}.`
    })

    return lines.join(' ')
  }, [authoritativeState.players, authoritativeState.turnResolutionHistory])

  const latestHumanTurnResolution = useMemo(() => {
    const humanPlayer = authoritativeState.players.find((player) => !player.isAI)
    if (!humanPlayer) {
      return undefined
    }

    return authoritativeState.turnResolutionHistory.find(
      (snapshot) => snapshot.playerId === humanPlayer.id,
    )
  }, [authoritativeState.players, authoritativeState.turnResolutionHistory])

  const startResolutionFlow = useCallback((allocation?: Allocation) => {
    if (!state.started || state.winnerId || !currentPlayer || isResolving) {
      return
    }

    const isSkippedTurn = currentPlayer.skippedTurns > 0

    dispatch({
      type: 'START_TURN_RESOLUTION',
      payload: {
        stage: 'resolving',
        message: isSkippedTurn
          ? `${currentPlayer.name} is resolving post effects...`
          : `${currentPlayer.name} is resolving Move → Claim → Sabotage...`,
      },
    })

    setPlaybackStage(isSkippedTurn ? 'post' : 'move')

    clearResolutionTimers()

    const continueResolution = () => {
      if (allocation) {
        dispatch({ type: 'ALLOCATE_DICE', payload: allocation })
      }

      dispatch({ type: 'RESOLVE_TURN' })

      if (!isSkippedTurn) {
        resolutionTimersRef.current.push(
          window.setTimeout(() => {
            setPlaybackStage('claim')
          }, resolveStageDelay),
        )
        resolutionTimersRef.current.push(
          window.setTimeout(() => {
            setPlaybackStage('sabotage')
          }, resolveStageDelay * 2),
        )
        resolutionTimersRef.current.push(
          window.setTimeout(() => {
            setPlaybackStage('post')
          }, resolveStageDelay * 3),
        )
      }

      resolutionTimersRef.current.push(window.setTimeout(() => {
        const nextPlayer =
          state.players.length > 0
            ? state.players[(state.currentPlayerIndex + 1) % state.players.length]
            : undefined

        dispatch({ type: 'NEXT_PLAYER' })
        dispatch({ type: 'END_TURN_RESOLUTION' })
        setPlaybackStage('idle')

        if (!isOnlineMode && mode === 'single' && nextPlayer?.isAI && !singlePlayerAutoContinueAiTurns) {
          setSinglePlayerAiTurnGate(true)
        }

        resolutionTimersRef.current = []
      }, isSkippedTurn ? resolveStageDelay * 2 : resolveStageDelay * 4))
    }

    if (state.animationEnabled) {
      void preloadDiceAnimationAssets()
      setResolveAnimationVariant(isSkippedTurn ? 'skip' : 'rolling')
      setShowResolveAnimation(true)
      resolutionTimersRef.current.push(
        window.setTimeout(() => {
          setShowResolveAnimation(false)
          continueResolution()
        }, RESOLVE_ANIMATION_MS),
      )
      return
    }

    continueResolution()
  }, [
    state.started,
    state.winnerId,
    state.animationEnabled,
    state.currentPlayerIndex,
    state.players,
    currentPlayer,
    mode,
    isOnlineMode,
    singlePlayerAutoContinueAiTurns,
    isResolving,
    clearResolutionTimers,
    resolveStageDelay,
  ])

  useEffect(() => {
    if (isOnlineMode || mode !== 'single' || !state.started || state.winnerId || !currentPlayer?.isAI) {
      setSinglePlayerAiTurnGate(false)
    }
  }, [isOnlineMode, mode, state.started, state.winnerId, currentPlayer?.isAI])

  useEffect(() => {
    if (isOnlineMode || !state.started || state.winnerId || !currentPlayer?.isAI || isResolving || singlePlayerAiTurnGate) {
      return
    }

    const timer = window.setTimeout(() => {
      startResolutionFlow()
    }, aiThinkDelay)

    return () => window.clearTimeout(timer)
  }, [
    isOnlineMode,
    state.started,
    state.winnerId,
    currentPlayer?.id,
    currentPlayer?.isAI,
    isResolving,
    singlePlayerAiTurnGate,
    startResolutionFlow,
    aiThinkDelay,
  ])

  useEffect(() => {
    const playerId = voyageCurrentPlayer?.id

    if (
      isOnlineMode ||
      !isVoyageHomeRoute ||
      authoritativeVoyageState.mode !== 'single' ||
      !authoritativeVoyageState.started ||
      authoritativeVoyageState.winnerId ||
      !playerId
    ) {
      setVoyageAiTurnGate(false)
      lastVoyageTurnRef.current = null
      return
    }

    const lastTurn = lastVoyageTurnRef.current
    const changedTurn = lastTurn?.turn !== authoritativeVoyageState.turn || lastTurn?.playerId !== playerId

    if (changedTurn) {
      if (voyageCurrentPlayer.isAI && !voyageAutoPlayAiTurns) {
        setVoyageAiTurnGate(true)
      } else {
        setVoyageAiTurnGate(false)
      }
    }

    if (voyageAutoPlayAiTurns && voyageAiTurnGate) {
      setVoyageAiTurnGate(false)
    }

    lastVoyageTurnRef.current = {
      turn: authoritativeVoyageState.turn,
      playerId,
    }
  }, [
    authoritativeVoyageState.mode,
    authoritativeVoyageState.started,
    authoritativeVoyageState.turn,
    authoritativeVoyageState.winnerId,
    isOnlineMode,
    isVoyageHomeRoute,
    voyageAutoPlayAiTurns,
    voyageCurrentPlayer,
    voyageAiTurnGate,
  ])

  const runVoyageRollWithAnimation = useCallback((player?: {
    id: string
    name: string
    isAI: boolean
    isCurseStartRoll: boolean
  }) => {
    if (isVoyageRollAnimating) {
      return
    }

    if (!animationEnabled) {
      voyageDispatch({ type: 'ROLL_DIE' })
      return
    }

    voyageRollTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    voyageRollTimersRef.current = []

    setVoyageRollAnimationPlayerName(player?.name)
    setVoyageRollAnimationPlayerId(player?.id)
    setVoyageRollAnimationDieColor(
      player?.isCurseStartRoll ? 'red' : player?.isAI ? 'green' : 'blue',
    )
    setIsVoyageRollAnimating(true)

    const spinMs = prefersReducedMotion ? Math.floor(VOYAGE_ROLL_SPIN_MS / 2) : VOYAGE_ROLL_SPIN_MS
    const revealMs = prefersReducedMotion
      ? Math.floor(VOYAGE_ROLL_RESULT_REVEAL_MS / 2)
      : VOYAGE_ROLL_RESULT_REVEAL_MS

    voyageRollTimersRef.current.push(window.setTimeout(() => {
      voyageDispatch({ type: 'ROLL_DIE' })
      voyageRollTimersRef.current.push(window.setTimeout(() => {
        setIsVoyageRollAnimating(false)
        setVoyageRollAnimationPlayerName(undefined)
        setVoyageRollAnimationPlayerId(undefined)
        setVoyageRollAnimationDieColor('blue')
        voyageRollTimersRef.current = []
      }, revealMs))
    }, spinMs))
  }, [animationEnabled, isVoyageRollAnimating, prefersReducedMotion])

  const runMythicRollWithAnimation = useCallback((player?: {
    name: string
    isAI: boolean
  }) => {
    if (isMythicRollAnimating || mythicRollAnimationActiveRef.current) {
      return
    }

    if (!animationEnabled) {
      mythicDispatch({ type: 'ROLL_DICE' })
      return
    }

    mythicRollTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    mythicRollTimersRef.current = []
    mythicRollAnimationActiveRef.current = true

    setMythicRollAnimationPlayerName(player?.name)
    setMythicRollAnimationDieColor(player?.isAI ? 'green' : 'blue')
    setIsMythicRollAnimating(true)

    const spinMs = prefersReducedMotion ? Math.floor(MYTHIC_ROLL_SPIN_MS / 2) : MYTHIC_ROLL_SPIN_MS
    const revealMs = prefersReducedMotion
      ? Math.floor(MYTHIC_ROLL_RESULT_REVEAL_MS / 2)
      : MYTHIC_ROLL_RESULT_REVEAL_MS

    mythicRollTimersRef.current.push(window.setTimeout(() => {
      mythicDispatch({ type: 'ROLL_DICE' })
      mythicRollTimersRef.current.push(window.setTimeout(() => {
        setIsMythicRollAnimating(false)
        setMythicRollAnimationPlayerName(undefined)
        setMythicRollAnimationDieColor('blue')
        mythicRollTimersRef.current = []
        mythicRollAnimationActiveRef.current = false
      }, revealMs))
    }, spinMs))
  }, [animationEnabled, isMythicRollAnimating, prefersReducedMotion])

  useEffect(() => {
    if (
      isOnlineMode ||
      !isVoyageHomeRoute ||
      !authoritativeVoyageState.started ||
      authoritativeVoyageState.winnerId ||
      !voyageCurrentPlayer?.isAI
    ) {
      setIsVoyageAiThinking(false)
      return
    }

    if (voyageAiTurnGate || isVoyageRollAnimating) {
      return
    }

    setIsVoyageAiThinking(true)
    const timer = window.setTimeout(() => {
      const action = chooseVoyageHomeAction(voyageCurrentPlayer, authoritativeVoyageState)
      if (action === 'ROLL_DIE') {
        runVoyageRollWithAnimation({
          id: voyageCurrentPlayer.id,
          name: voyageCurrentPlayer.name,
          isAI: voyageCurrentPlayer.isAI,
          isCurseStartRoll: voyageCurrentPlayer.pendingCurse && !voyageCurrentPlayer.curseStartResolvedThisTurn,
        })
      } else {
        voyageDispatch({ type: action })
      }
      setIsVoyageAiThinking(false)
    }, VOYAGE_AI_THINK_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      setIsVoyageAiThinking(false)
    }
  }, [
    authoritativeVoyageState,
    isOnlineMode,
    isVoyageHomeRoute,
    isVoyageRollAnimating,
    runVoyageRollWithAnimation,
    voyageAiTurnGate,
    voyageCurrentPlayer,
  ])

  useEffect(() => {
    if (
      !isMythicRevealRoute ||
      mode !== 'single' ||
      !authoritativeMythicState.started ||
      authoritativeMythicState.winnerId ||
      !mythicCurrentPlayer?.isAI ||
      isMythicRollAnimating
    ) {
      setIsMythicAiThinking(false)
      return
    }

    setIsMythicAiThinking(true)
    const timer = window.setTimeout(() => {
      const nextAction = chooseMythicRevealAction(authoritativeMythicState, mythicCurrentPlayer)
      if (nextAction?.type === 'ROLL_DICE') {
        runMythicRollWithAnimation({
          name: mythicCurrentPlayer.name,
          isAI: true,
        })
      } else if (nextAction) {
        mythicDispatch(nextAction)
      }
      setIsMythicAiThinking(false)
    }, MYTHIC_AI_THINK_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      setIsMythicAiThinking(false)
    }
  }, [
    authoritativeMythicState,
    isMythicRollAnimating,
    isMythicRevealRoute,
    mode,
    mythicCurrentPlayer,
    runMythicRollWithAnimation,
  ])

  useEffect(() => {
    if (!isMythicRevealRoute || !authoritativeMythicState.started) {
      setMythicSabotageHitTargetFace(null)
      setMythicSabotageHitPlayerId(null)
      lastHandledMythicLogIdRef.current = null
      return
    }

    const latestLog = authoritativeMythicState.log[0]
    if (!latestLog || latestLog.id === lastHandledMythicLogIdRef.current) {
      return
    }

    lastHandledMythicLogIdRef.current = latestLog.id

    const sabotageMatch = latestLog.message.match(/sabotaged section (\d+) from (.+)\./i)
    if (!sabotageMatch) {
      return
    }

    const targetFace = Number(sabotageMatch[1])
    const targetPlayerName = sabotageMatch[2]?.trim()
    const targetPlayer = authoritativeMythicState.players.find((player) => player.name === targetPlayerName)

    if (!targetPlayer || !Number.isInteger(targetFace)) {
      return
    }

    if (mythicSabotageHitTimerRef.current !== null) {
      window.clearTimeout(mythicSabotageHitTimerRef.current)
      mythicSabotageHitTimerRef.current = null
    }

    setMythicSabotageHitPlayerId(targetPlayer.id)
    setMythicSabotageHitTargetFace(targetFace)
    setMythicSabotageHitToken((token) => token + 1)

    mythicSabotageHitTimerRef.current = window.setTimeout(() => {
      setMythicSabotageHitTargetFace(null)
      setMythicSabotageHitPlayerId(null)
      mythicSabotageHitTimerRef.current = null
    }, 500)
  }, [isMythicRevealRoute, authoritativeMythicState.started, authoritativeMythicState.log, authoritativeMythicState.players])

  const buildVoyageAiProfiles = (count: number): VoyageHomeAiProfile[] => {
    const cycle: VoyageHomeAiProfile[] = ['odys', 'posei', 'poly']
    return Array.from({ length: count }, (_, index) => cycle[index % cycle.length])
  }

  const buildVoyageAiProfilesForSelection = (
    count: number,
    selectedAiSlug?: string,
  ): VoyageHomeAiProfile[] => {
    const base = buildVoyageAiProfiles(count)
    if (!selectedAiSlug || base.length === 0) {
      return base
    }

    const mapped = AI_SLUG_TO_VOYAGE_PROFILE[selectedAiSlug.toLowerCase()]
    if (!mapped) {
      return base
    }

    base[0] = mapped
    return base
  }

  const buildVoyageAiNamesForSelection = (count: number, selectedAiSlug?: string): string[] | undefined => {
    if (!selectedAiSlug || count <= 0) {
      return undefined
    }

    const selected = findAICharacterBySlug(selectedAiSlug)
    const displayName = selected?.shortName?.trim()
    if (!displayName) {
      return undefined
    }

    const names = Array.from({ length: count }, () => '')
    names[0] = displayName
    return names
  }

  const handleStart = () => {
    if (selectedGame.status !== 'active') {
      return
    }

    if (mode === 'multiplayer') {
      return
    }

    if (selectedGame.slug === 'voyage-home') {
      if (mode === 'hotseat') {
        const parsed = hotseatNames
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean)
          .slice(0, hotseatCount)

        const names = Array.from({ length: hotseatCount }, (_, index) => parsed[index] || `Captain ${index + 1}`)

        voyageDispatch({
          type: 'INIT_VOYAGE_HOME',
          payload: {
            mode: 'hotseat',
            humanNames: names,
            targetLeagues: DEFAULT_TARGET_LEAGUES,
            debugEnabled,
          },
        })

        trackUnifiedPlayEvent('voyage_home_start_clicked', {
          mode: 'hotseat',
          playerCount: hotseatCount,
        })
        voyageStartClickedAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now()
        navigate('/games/voyage-home')
        return
      }

      const instantName = humanName.trim() || 'Captain'
      voyageDispatch({
        type: 'INIT_VOYAGE_HOME',
        payload: {
          mode: 'single',
          humanNames: [instantName],
          aiProfiles: buildVoyageAiProfiles(aiCount),
          targetLeagues: DEFAULT_TARGET_LEAGUES,
          debugEnabled,
        },
      })
      trackUnifiedPlayEvent('voyage_home_start_clicked', {
        mode: 'single',
        aiCount,
      })
      voyageStartClickedAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now()
      navigate('/games/voyage-home')
      return
    }

    if (selectedGame.slug === 'mythic-reveal') {
      const instantName = humanName.trim() || 'Captain'
      mythicDispatch({
        type: 'INIT_MYTHIC_REVEAL',
        payload: {
          mode: 'single',
          humanName: instantName,
          aiProfile: mythicAiProfile,
          debugEnabled,
        },
      })
      navigate('/games/mythic-reveal')
      return
    }

    if (mode === 'hotseat') {
      const parsed = hotseatNames
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean)
        .slice(0, hotseatCount)

      const names = Array.from({ length: hotseatCount }, (_, index) => {
        return parsed[index] || `Captain ${index + 1}`
      })

      dispatch({
        type: 'INIT_GAME',
        payload: {
          mode,
          humanNames: names,
          aiCount: 0,
          difficulty,
          debugEnabled,
          animationEnabled,
        },
      })
      navigate(`/games/${SPACE_RACE_GAME.slug}`)
      return
    }

    dispatch({
      type: 'INIT_GAME',
      payload: {
        mode,
        humanNames: [humanName.trim() || 'Captain'],
        aiCount,
        difficulty,
        debugEnabled,
        animationEnabled,
      },
    })
    navigate(`/games/${SPACE_RACE_GAME.slug}`)
  }

  const handleStartInstantAdventure = useCallback((options?: { aiCount?: number; selectedAiSlug?: string }) => {
    const selected = findGameBySlug(selectedGameSlug) ?? SPACE_RACE_GAME
    const localAiCount = options?.aiCount ?? 2
    const instantName = (profileDisplayName?.trim() || humanName.trim() || 'Captain')

    trackUnifiedPlayEvent('play_start_clicked', {
      entryPoint: 'INSTANT_ADVENTURE',
      aiCount: localAiCount,
      difficulty: 'medium',
      gameSlug: selected.slug,
    })

    setQuickOnlineFlowActive(false)
    setHomeStartMode('INSTANT')
    clearOnlineContextForOfflineStart()
    setMode('single')
    setDifficulty('medium')
    setAiCount(localAiCount)
    setOnlineError(null)
    setOnlineStatusMessage('Launching Instant Adventure...')
    setMatchStartStateTracked('ENTERED_MATCH', {
      entryPoint: 'INSTANT_ADVENTURE',
      gameSlug: selected.slug,
    })

    if (selected.slug === 'voyage-home') {
      voyageDispatch({
        type: 'INIT_VOYAGE_HOME',
        payload: {
          mode: 'single',
          humanNames: [instantName],
          aiProfiles: buildVoyageAiProfilesForSelection(localAiCount, options?.selectedAiSlug),
          aiNames: buildVoyageAiNamesForSelection(localAiCount, options?.selectedAiSlug),
          targetLeagues: DEFAULT_TARGET_LEAGUES,
          debugEnabled,
        },
      })
      navigate('/games/voyage-home')
    } else if (selected.slug === 'mythic-reveal') {
      mythicDispatch({
        type: 'INIT_MYTHIC_REVEAL',
        payload: {
          mode: 'single',
          humanName: instantName,
          aiProfile: options?.selectedAiSlug
            ? buildMythicAiProfileForSelection(options.selectedAiSlug)
            : mythicAiProfile,
          debugEnabled,
        },
      })
      navigate('/games/mythic-reveal')
    } else {
      dispatch({
        type: 'INIT_GAME',
        payload: {
          mode: 'single',
          humanNames: [instantName],
          aiCount: localAiCount,
          selectedAiSlugs: options?.selectedAiSlug ? [options.selectedAiSlug] : undefined,
          difficulty: 'medium',
          debugEnabled,
          animationEnabled,
        },
      })
      navigate(`/games/${SPACE_RACE_GAME.slug}`)
    }

    trackUnifiedPlayEvent('match_entered', {
      entryPoint: 'INSTANT_ADVENTURE',
      humanCount: 1,
      aiCount: localAiCount,
      gameSlug: selected.slug,
      selectedAiSlug: options?.selectedAiSlug,
    })
  }, [
    animationEnabled,
    clearOnlineContextForOfflineStart,
    debugEnabled,
    humanName,
    navigate,
    profileDisplayName,
    selectedGameSlug,
    mythicAiProfile,
    setMatchStartStateTracked,
    trackUnifiedPlayEvent,
  ])

  const submitVoyageOnlineAction = useCallback(
    async (action: 'ROLL_DIE' | 'HOLD_TURN_TOTAL' | 'APPLY_CURSE_TO_LEADER') => {
      if (!isOnlineMode || !onlineSessionId || !onlineSnapshot || !multiplayerIdentity || !voyageCurrentPlayer) {
        setOnlineError('You cannot submit a Voyage Home action right now.')
        return
      }

      if (onlineSnapshot.gameSlug !== 'voyage-home') {
        setOnlineError('Active session is not a Voyage Home match.')
        return
      }

      const actorSeat = onlineSnapshot.playerSeats.find((seat) => seat.userId === multiplayerIdentity.userId)
      const actorPlayerId = actorSeat ? `p${actorSeat.seat}` : null

      if (!actorPlayerId || voyageCurrentPlayer.id !== actorPlayerId || voyageCurrentPlayer.isAI) {
        setOnlineError('It is not your turn.')
        return
      }

      try {
        setOnlineSubmitting(true)
        setOnlineError(null)

        const token = await getApiAccessToken()
        const response = await fetch('/api/sessions/turn-intent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sessionId: onlineSessionId,
            actorUserId: multiplayerIdentity.userId,
            actorPlayerId,
            expectedVersion: onlineSnapshot.version,
            voyageAction: action,
            clientRequestId: crypto.randomUUID(),
            sentAt: new Date().toISOString(),
          }),
        })

        const raw = await response.text().catch(() => '')
        let ack: (TurnAck & { snapshot?: SessionSnapshot }) | null = null

        if (raw) {
          try {
            ack = JSON.parse(raw) as TurnAck & { snapshot?: SessionSnapshot }
          } catch {
            if (!response.ok) {
              throw new Error(`Turn intent failed (${response.status}): ${raw.slice(0, 120)}`)
            }

            throw new Error('Turn intent endpoint returned non-JSON response.')
          }
        }

        if (!response.ok || !ack?.accepted) {
          const reason = ack?.reason ?? `Turn intent failed (${response.status})`
          setOnlineError(reason)

          if (ack?.reason === 'STALE_VERSION' || ack?.reason === 'NOT_YOUR_TURN') {
            await refreshOnlineSnapshot()
          }

          return
        }

        if (ack?.snapshot) {
          setOnlineSnapshot(ack.snapshot)
        }
      } catch (error) {
        setOnlineError(error instanceof Error ? error.message : 'Failed to submit Voyage action.')
      } finally {
        setOnlineSubmitting(false)
      }
    },
    [
      getApiAccessToken,
      isOnlineMode,
      multiplayerIdentity,
      onlineSessionId,
      onlineSnapshot,
      refreshOnlineSnapshot,
      voyageCurrentPlayer,
    ],
  )

  const handleVoyageRoll = useCallback(() => {
    if (
      !authoritativeVoyageState.started ||
      authoritativeVoyageState.winnerId ||
      voyageCurrentPlayer?.isAI ||
      isVoyageRollAnimating
    ) {
      console.debug('[voyage-home] ROLL_DIE blocked', {
        started: authoritativeVoyageState.started,
        winnerId: authoritativeVoyageState.winnerId,
        currentPlayerId: voyageCurrentPlayer?.id,
        currentPlayerName: voyageCurrentPlayer?.name,
        currentPlayerIsAI: voyageCurrentPlayer?.isAI,
        rollAnimating: isVoyageRollAnimating,
        currentPlayerIndex: authoritativeVoyageState.currentPlayerIndex,
        turn: authoritativeVoyageState.turn,
        round: authoritativeVoyageState.round,
      })
      return
    }

    if (isOnlineMode) {
      void submitVoyageOnlineAction('ROLL_DIE')
      return
    }

    console.debug('[voyage-home] ROLL_DIE dispatch', {
      currentPlayerId: voyageCurrentPlayer.id,
      currentPlayerName: voyageCurrentPlayer.name,
      pendingCurse: voyageCurrentPlayer.pendingCurse,
      turnTotal: voyageCurrentPlayer.turnTotal,
      turn: authoritativeVoyageState.turn,
      round: authoritativeVoyageState.round,
    })

    if (authoritativeVoyageState.log.length <= 1) {
      trackUnifiedPlayEvent('voyage_home_first_roll')
    }
    runVoyageRollWithAnimation({
      id: voyageCurrentPlayer.id,
      name: voyageCurrentPlayer.name,
      isAI: voyageCurrentPlayer.isAI,
      isCurseStartRoll: voyageCurrentPlayer.pendingCurse && !voyageCurrentPlayer.curseStartResolvedThisTurn,
    })
  }, [
    authoritativeVoyageState.log.length,
    authoritativeVoyageState.round,
    authoritativeVoyageState.started,
    authoritativeVoyageState.turn,
    authoritativeVoyageState.winnerId,
    isOnlineMode,
    isVoyageRollAnimating,
    runVoyageRollWithAnimation,
    submitVoyageOnlineAction,
    trackUnifiedPlayEvent,
    voyageCurrentPlayer,
  ])

  const handleVoyageHold = useCallback(() => {
    if (!authoritativeVoyageState.started || authoritativeVoyageState.winnerId || voyageCurrentPlayer?.isAI) {
      return
    }

    if (isOnlineMode) {
      void submitVoyageOnlineAction('HOLD_TURN_TOTAL')
      return
    }

    voyageDispatch({ type: 'HOLD_TURN_TOTAL' })
  }, [
    authoritativeVoyageState.started,
    authoritativeVoyageState.winnerId,
    isOnlineMode,
    submitVoyageOnlineAction,
    voyageCurrentPlayer?.isAI,
  ])

  const handleVoyageCurse = useCallback(() => {
    if (!authoritativeVoyageState.started || authoritativeVoyageState.winnerId || voyageCurrentPlayer?.isAI) {
      return
    }

    if (isOnlineMode) {
      void submitVoyageOnlineAction('APPLY_CURSE_TO_LEADER')
      return
    }

    voyageDispatch({ type: 'APPLY_CURSE_TO_LEADER' })
  }, [
    authoritativeVoyageState.started,
    authoritativeVoyageState.winnerId,
    isOnlineMode,
    submitVoyageOnlineAction,
    voyageCurrentPlayer?.isAI,
  ])

  const handleVoyageNewGame = useCallback(() => {
    voyageRollTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    voyageRollTimersRef.current = []

    setIsVoyageRollAnimating(false)
    setVoyageRollAnimationPlayerName(undefined)
    setVoyageRollAnimationPlayerId(undefined)
    setVoyageRollAnimationDieColor('blue')
    setIsVoyageShipwreckAnimating(false)
    setVoyageShipwreckPlayerName(undefined)

    if (voyageShipwreckTimerRef.current !== null) {
      window.clearTimeout(voyageShipwreckTimerRef.current)
      voyageShipwreckTimerRef.current = null
    }

    if (voyageCelebrationTimerRef.current !== null) {
      window.clearTimeout(voyageCelebrationTimerRef.current)
      voyageCelebrationTimerRef.current = null
    }

    lastVoyageShipwreckKeyRef.current = null
    setShowVoyageWinCelebration(false)
    setVoyageAiTurnGate(false)
    voyageDispatch({ type: 'NEW_GAME' })
    navigate('/')
  }, [navigate])

  const handleMythicRoll = useCallback(() => {
    if (
      !authoritativeMythicState.started ||
      authoritativeMythicState.winnerId ||
      !mythicCurrentPlayer ||
      mythicCurrentPlayer.isAI
    ) {
      return
    }

    runMythicRollWithAnimation({
      name: mythicCurrentPlayer.name,
      isAI: false,
    })
  }, [
    authoritativeMythicState.started,
    authoritativeMythicState.winnerId,
    mythicCurrentPlayer,
    runMythicRollWithAnimation,
  ])

  const handleMythicReveal = useCallback((face: number) => {
    if (!authoritativeMythicState.started || authoritativeMythicState.winnerId || mythicCurrentPlayer?.isAI) {
      return
    }

    mythicDispatch({ type: 'CHOOSE_REVEAL', payload: { face } })
  }, [authoritativeMythicState.started, authoritativeMythicState.winnerId, mythicCurrentPlayer?.isAI])

  const handleMythicSabotage = useCallback((face: number) => {
    if (!authoritativeMythicState.started || authoritativeMythicState.winnerId || mythicCurrentPlayer?.isAI) {
      return
    }

    mythicDispatch({ type: 'CHOOSE_SABOTAGE', payload: { targetFace: face } })
  }, [authoritativeMythicState.started, authoritativeMythicState.winnerId, mythicCurrentPlayer?.isAI])

  const handleMythicEndTurn = useCallback(() => {
    if (!authoritativeMythicState.started || authoritativeMythicState.winnerId || mythicCurrentPlayer?.isAI) {
      return
    }

    mythicDispatch({ type: 'END_TURN' })
  }, [authoritativeMythicState.started, authoritativeMythicState.winnerId, mythicCurrentPlayer?.isAI])

  const handleMythicNewGame = useCallback(() => {
    mythicRollTimersRef.current.forEach((timer) => window.clearTimeout(timer))
    mythicRollTimersRef.current = []
    mythicRollAnimationActiveRef.current = false

    if (mythicSabotageHitTimerRef.current !== null) {
      window.clearTimeout(mythicSabotageHitTimerRef.current)
      mythicSabotageHitTimerRef.current = null
    }

    setIsMythicRollAnimating(false)
    setMythicRollAnimationPlayerName(undefined)
    setMythicRollAnimationDieColor('blue')
    setMythicSabotageHitTargetFace(null)
    setMythicSabotageHitPlayerId(null)
    lastHandledMythicLogIdRef.current = null

    if (mythicCelebrationTimerRef.current !== null) {
      window.clearTimeout(mythicCelebrationTimerRef.current)
      mythicCelebrationTimerRef.current = null
    }

    setIsMythicAiThinking(false)
    setShowMythicWinCelebration(false)

    const previousImageIds = authoritativeMythicState.players
      .map((player) => player.board.imageId)
      .filter((id): id is string => Boolean(id))

    mythicDispatch({
      type: 'INIT_MYTHIC_REVEAL',
      payload: {
        mode: authoritativeMythicState.mode,
        humanName: authoritativeMythicState.players[0]?.name,
        rivalName: authoritativeMythicState.players[1]?.name,
        aiProfile: authoritativeMythicState.players[1]?.aiProfile ?? mythicAiProfile,
        debugEnabled: authoritativeMythicState.debugEnabled,
        forcedImageIds: buildMythicRematchImageIds(previousImageIds),
      },
    })
  }, [authoritativeMythicState, mythicAiProfile])

  const handleMythicBackToHome = useCallback(() => {
    navigate('/')
  }, [navigate])

  const leaveCurrentLobbySessionIfNeeded = useCallback(async () => {
    if (!onlineSessionId) {
      return
    }

    if (onlineSnapshot?.gameState.started) {
      return
    }

    try {
      const token = await getApiAccessToken()
      await fetch('/api/sessions/leave', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId: onlineSessionId,
          clientRequestId: crypto.randomUUID(),
        }),
      })
    } catch (error) {
      if (import.meta.env.DEV) {
        console.debug('[online] best-effort lobby leave failed', error)
      }
    } finally {
      await detachOnlineSession()
      void refreshPresenceData()
    }
  }, [detachOnlineSession, getApiAccessToken, onlineSessionId, onlineSnapshot?.gameState.started, refreshPresenceData])

  const handleStartOnlineAiMatch = useCallback(
    async (aiSlug: string) => {
      const aiCharacter = findAICharacterBySlug(aiSlug)
      const aiLabel = aiCharacter?.shortName ?? 'AI Rival'

      trackUnifiedPlayEvent('online_target_selected', {
        targetType: 'ai',
        targetId: aiSlug,
      })

      setOnlineError(null)
      setOnlineStatusMessage(`Starting ${aiLabel} adventure...`)
      setMatchStartStateTracked('STARTING', {
        entryPoint: 'FAST_ONLINE',
        targetType: 'ai',
      })

      try {
        await leaveCurrentLobbySessionIfNeeded()
        handleStartInstantAdventure({
          aiCount: 1,
          selectedAiSlug: aiSlug,
        })
      } catch (error) {
        setOnlineError(error instanceof Error ? error.message : 'Failed to start online AI match.')
        setMatchStartStateTracked('ERROR', {
          entryPoint: 'FAST_ONLINE',
          targetType: 'ai',
        })
      }
    },
    [
      handleStartInstantAdventure,
      leaveCurrentLobbySessionIfNeeded,
      setMatchStartStateTracked,
      trackUnifiedPlayEvent,
    ],
  )

  const handleSelectHomeStartMode = useCallback(
    (nextMode: HomeStartMode) => {
      if (selectedGame.slug === 'mythic-reveal' && nextMode !== 'INSTANT') {
        setHomeModeHint('Mythic Reveal currently supports Instant Adventure only.')
        return
      }

      if (nextMode === 'ONLINE' && !multiplayerEligibility.eligible) {
        setHomeModeHint('Log in to play Online Match against other users.')
        return
      }

      setHomeModeHint(null)

      if (nextMode !== 'ONLINE') {
        clearOnlineContextForOfflineStart()
      }

      setHomeStartMode(nextMode)
      setOnlineError(null)

      if (nextMode === 'INSTANT') {
        setMode('single')
        setQuickOnlineFlowActive(false)
        setMatchStartStateTracked('IDLE')
        setOnlineStatusMessage('Configure your AI adventure, then click Start Game.')
        return
      }

      if (nextMode === 'HOTSEAT') {
        setMode('hotseat')
        setQuickOnlineFlowActive(false)
        setMatchStartStateTracked('IDLE')
        setOnlineStatusMessage('Set local players, then click Start Game.')
        return
      }

      setMode('multiplayer')
      setQuickOnlineFlowActive(false)
      setMatchStartStateTracked('IDLE')
      setOnlineStatusMessage('Choose from waiting humans or AI opponents, then start matchmaking.')
    },
    [
      clearOnlineContextForOfflineStart,
      multiplayerEligibility.eligible,
      selectedGame.slug,
      setMatchStartStateTracked,
    ],
  )

  const handleKeepWaitingQuickOnline = useCallback(() => {
    trackUnifiedPlayEvent('online_wait_keep_waiting_clicked')
    setOnlineError(null)
    setOnlineStatusMessage('Continuing to wait for a player...')
    setOnlineWaitState('WAITING_PRIMARY')
    setOnlinePrimaryTimerExpiresAt(Date.now() + ONLINE_PRIMARY_WAIT_TIMEOUT_MS)
    setOnlineDecisionTimerExpiresAt(null)
    setMatchStartStateTracked('SEARCHING_PLAYERS', {
      entryPoint: 'FAST_ONLINE',
      reason: 'KEEP_WAITING',
    })
  }, [setMatchStartStateTracked, trackUnifiedPlayEvent])

  const handleStartWithAiFallback = useCallback(() => {
    trackUnifiedPlayEvent('online_wait_instant_adventure_clicked')

    setOnlineWaitState('IDLE')
    setOnlinePrimaryTimerExpiresAt(null)
    setOnlineDecisionTimerExpiresAt(null)
    setOnlineStatusMessage('Switching to Instant Adventure setup...')

    void (async () => {
      await leaveCurrentLobbySessionIfNeeded()
      handleSelectHomeStartMode('INSTANT')
    })()
  }, [handleSelectHomeStartMode, leaveCurrentLobbySessionIfNeeded, trackUnifiedPlayEvent])

  const handleSelectWaitingHuman = useCallback(
    async (seat: PresenceDirectoryEntry) => {
      if (!seat.sessionId) {
        setOnlineError(`Could not join ${seat.displayName}: session unavailable.`)
        return
      }

      setOnlineJoinSessionId(seat.sessionId)
      trackUnifiedPlayEvent('online_target_selected', {
        targetType: 'human',
        targetId: seat.userId,
        sessionId: seat.sessionId,
      })
      setOnlineWaitState('IDLE')
      setOnlinePrimaryTimerExpiresAt(null)
      setOnlineDecisionTimerExpiresAt(null)
      setOnlineStatusMessage(`Joining ${seat.displayName}...`)

      if (!multiplayerEligibility.eligible) {
        setOnlineError('Login is required before joining an online match.')
        return
      }

      try {
        setOnlineError(null)

        if (onlineSessionId && onlineSessionId !== seat.sessionId) {
          await leaveCurrentLobbySessionIfNeeded()
        }

        const token = await getApiAccessToken()
        const response = await fetch('/api/sessions/join', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sessionId: seat.sessionId,
          }),
        })

        if (!response.ok) {
          throw new Error(await buildApiErrorMessage(response, 'Join failed'))
        }

        setOnlineSessionId(seat.sessionId)
        await connectOnlineSession(seat.sessionId)
        setMatchStartStateTracked('ENTERED_MATCH', {
          entryPoint: 'FAST_ONLINE',
          targetType: 'human',
          sessionId: seat.sessionId,
        })
        trackUnifiedPlayEvent('online_match_started', {
          targetType: 'human',
          sessionId: seat.sessionId,
        })
      } catch (error) {
        setOnlineError(error instanceof Error ? error.message : 'Failed to join selected player.')
        setOnlineStatusMessage(null)
      }
    },
    [
      connectOnlineSession,
      getApiAccessToken,
      leaveCurrentLobbySessionIfNeeded,
      multiplayerEligibility.eligible,
      onlineSessionId,
      setMatchStartStateTracked,
      trackUnifiedPlayEvent,
    ],
  )

  useEffect(() => {
    if (homeStartMode !== 'ONLINE' || !multiplayerEligibility.eligible) {
      return
    }

    if (isOnlineMode || onlineLobbyBootstrappingRef.current) {
      return
    }

    let cancelled = false
    onlineLobbyBootstrappingRef.current = true

    void (async () => {
      try {
        const selected = findGameBySlug(selectedGameSlug) ?? SPACE_RACE_GAME
        const token = await getApiAccessToken()
        const response = await fetch('/api/matchmaking/queue', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            gameSlug: selected.slug,
          }),
        })

        if (!response.ok) {
          throw new Error(await buildApiErrorMessage(response, 'Failed to enter waiting lobby'))
        }

        const body = (await response.json()) as { sessionId: string }
        if (cancelled) {
          return
        }

        setOnlineSessionId(body.sessionId)
        await connectOnlineSession(body.sessionId)

        if (!cancelled) {
          setOnlineError(null)
          setOnlineStatusMessage('You are now visible in Waiting humans.')
          void refreshPresenceData()
        }
      } catch (error) {
        if (!cancelled) {
          setOnlineError(error instanceof Error ? error.message : 'Failed to enter waiting lobby.')
        }
      } finally {
        onlineLobbyBootstrappingRef.current = false
      }
    })()

    return () => {
      cancelled = true
      onlineLobbyBootstrappingRef.current = false
    }
  }, [
    connectOnlineSession,
    getApiAccessToken,
    homeStartMode,
    isOnlineMode,
    multiplayerEligibility.eligible,
    refreshPresenceData,
    selectedGameSlug,
  ])

  useEffect(() => {
    if (homeStartMode !== 'ONLINE' || !multiplayerEligibility.eligible) {
      if (onlineWaitState !== 'IDLE' || onlinePrimaryTimerExpiresAt !== null || onlineDecisionTimerExpiresAt !== null) {
        setOnlineWaitState('IDLE')
        setOnlinePrimaryTimerExpiresAt(null)
        setOnlineDecisionTimerExpiresAt(null)
      }
      return
    }

    if (onlineSnapshot?.gameState.started) {
      if (onlineWaitState !== 'IDLE' || onlinePrimaryTimerExpiresAt !== null || onlineDecisionTimerExpiresAt !== null) {
        setOnlineWaitState('IDLE')
        setOnlinePrimaryTimerExpiresAt(null)
        setOnlineDecisionTimerExpiresAt(null)
      }
      return
    }

    if (onlineWaitState !== 'IDLE') {
      return
    }

    const expiresAt = Date.now() + ONLINE_PRIMARY_WAIT_TIMEOUT_MS
    setOnlineWaitState('WAITING_PRIMARY')
    setOnlinePrimaryTimerExpiresAt(expiresAt)
    setOnlineDecisionTimerExpiresAt(null)
    setOnlineStatusMessage('Online Match is active. Pick a human or AI, or keep waiting up to 60 seconds.')
    setMatchStartStateTracked('SEARCHING_PLAYERS', {
      entryPoint: 'FAST_ONLINE',
      waitPhase: 'primary',
    })
    trackUnifiedPlayEvent('online_wait_timer_started', {
      phase: 'primary',
      timeoutMs: ONLINE_PRIMARY_WAIT_TIMEOUT_MS,
    })
  }, [
    homeStartMode,
    multiplayerEligibility.eligible,
    onlineDecisionTimerExpiresAt,
    onlinePrimaryTimerExpiresAt,
    onlineSnapshot?.gameState.started,
    onlineWaitState,
    setMatchStartStateTracked,
    trackUnifiedPlayEvent,
  ])

  useEffect(() => {
    if (onlineWaitState !== 'WAITING_PRIMARY' || onlinePrimaryTimerExpiresAt === null) {
      return
    }

    const remainingMs = Math.max(0, onlinePrimaryTimerExpiresAt - Date.now())
    const timer = window.setTimeout(() => {
      trackUnifiedPlayEvent('online_wait_timer_expired', {
        phase: 'primary',
      })
      const decisionExpiresAt = Date.now() + ONLINE_DECISION_WAIT_TIMEOUT_MS
      setOnlineWaitState('WAITING_DECISION')
      setOnlineDecisionTimerExpiresAt(decisionExpiresAt)
      setOnlineStatusMessage('No selection yet. Keep waiting or return to Instant Adventure within 60 seconds.')
      setMatchStartStateTracked('WAITING_USER_DECISION', {
        entryPoint: 'FAST_ONLINE',
        timeoutMs: ONLINE_DECISION_WAIT_TIMEOUT_MS,
      })
      trackUnifiedPlayEvent('online_wait_timer_started', {
        phase: 'decision',
        timeoutMs: ONLINE_DECISION_WAIT_TIMEOUT_MS,
      })
    }, remainingMs)

    return () => window.clearTimeout(timer)
  }, [onlinePrimaryTimerExpiresAt, onlineWaitState, setMatchStartStateTracked, trackUnifiedPlayEvent])

  useEffect(() => {
    if (onlineWaitState !== 'WAITING_DECISION' || onlineDecisionTimerExpiresAt === null) {
      return
    }

    const remainingMs = Math.max(0, onlineDecisionTimerExpiresAt - Date.now())
    const timer = window.setTimeout(() => {
      trackUnifiedPlayEvent('online_wait_timer_expired', {
        phase: 'decision',
      })

      if (onlineSessionId) {
        const expiresAt = Date.now() + ONLINE_PRIMARY_WAIT_TIMEOUT_MS
        setOnlineStatusMessage('Still waiting for match confirmation...')
        setOnlineWaitState('WAITING_PRIMARY')
        setOnlinePrimaryTimerExpiresAt(expiresAt)
        setOnlineDecisionTimerExpiresAt(null)
        return
      }

      setOnlineStatusMessage('No selection made in time. Returning to Instant Adventure.')
      handleSelectHomeStartMode('INSTANT')
    }, remainingMs)

    return () => window.clearTimeout(timer)
  }, [handleSelectHomeStartMode, onlineDecisionTimerExpiresAt, onlineSessionId, onlineWaitState, trackUnifiedPlayEvent])

  useEffect(() => {
    if (
      homeStartMode !== 'ONLINE' ||
      !onlineSessionId ||
      onlineSnapshot?.gameState.started ||
      (onlineWaitState !== 'WAITING_PRIMARY' && onlineWaitState !== 'WAITING_DECISION')
    ) {
      return
    }

    const interval = window.setInterval(() => {
      if (!onlineRealtimeRef.current) {
        return
      }

      void onlineRealtimeRef.current.refreshSnapshot().catch(() => undefined)
    }, 2000)

    return () => {
      window.clearInterval(interval)
    }
  }, [homeStartMode, onlineSessionId, onlineSnapshot?.gameState.started, onlineWaitState])

  useEffect(() => {
    if (!quickOnlineFlowActive || !onlineSessionId || !onlineSnapshot) {
      return
    }

    if (!onlineSnapshot.gameState.started) {
      setMatchStartStateTracked('SEAT_UPDATE', {
        sessionId: onlineSessionId,
        version: onlineSnapshot.version,
      })
      return
    }

    setMatchStartStateTracked('STARTING', {
      sessionId: onlineSessionId,
      version: onlineSnapshot.version,
    })

    const timer = window.setTimeout(() => {
      setMatchStartStateTracked('ENTERED_MATCH', {
        sessionId: onlineSessionId,
        version: onlineSnapshot.version,
      })
      trackUnifiedPlayEvent('match_entered', {
        entryPoint: 'FAST_ONLINE',
        sessionId: onlineSessionId,
        humanCount: onlineSnapshot.playerSeats.filter((seat) => !seat.isAI).length,
        aiCount: onlineSnapshot.playerSeats.filter((seat) => seat.isAI).length,
      })
    }, 220)

    return () => window.clearTimeout(timer)
  }, [onlineSessionId, onlineSnapshot, quickOnlineFlowActive, setMatchStartStateTracked, trackUnifiedPlayEvent])

  useEffect(() => {
    if (!onlineSnapshot?.gameState.started) {
      return
    }

    const targetPath =
      onlineSnapshot.gameSlug === 'voyage-home' ? '/games/voyage-home' : `/games/${SPACE_RACE_GAME.slug}`

    if (pathname === targetPath) {
      return
    }

    navigate(targetPath)
  }, [navigate, onlineSnapshot?.gameState.started, onlineSnapshot?.gameSlug, pathname])

  const handleEndTurn = () => {
    if (!currentPlayer || currentPlayer.isAI || isResolving) {
      return
    }

    if (isOnlineMode) {
      void (async () => {
        if (!onlineSessionId || !onlineSnapshot || !multiplayerIdentity || !isOnlineActivePlayer) {
          setOnlineError('You cannot submit a turn right now.')
          return
        }

        if (currentPlayer.skippedTurns <= 0 && !allDiceAllocated(draftAllocation)) {
          return
        }

        const allocationForIntent: Allocation =
          currentPlayer.skippedTurns > 0
            ? {
                move: [],
                claim: [],
                sabotage: [],
              }
            : draftAllocation

        try {
          setOnlineSubmitting(true)
          setOnlineError(null)

          const token = await getApiAccessToken()
          const response = await fetch('/api/sessions/turn-intent', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              sessionId: onlineSessionId,
              actorUserId: multiplayerIdentity.userId,
              actorPlayerId: currentPlayer.id,
              expectedVersion: onlineSnapshot.version,
              allocation: allocationForIntent,
              clientRequestId: crypto.randomUUID(),
              sentAt: new Date().toISOString(),
            }),
          })

          const raw = await response.text().catch(() => '')
          let ack: (TurnAck & { snapshot?: SessionSnapshot }) | null = null

          if (raw) {
            try {
              ack = JSON.parse(raw) as TurnAck & { snapshot?: SessionSnapshot }
            } catch {
              if (!response.ok) {
                throw new Error(`Turn intent failed (${response.status}): ${raw.slice(0, 120)}`)
              }

              throw new Error('Turn intent endpoint returned non-JSON response.')
            }
          }

          if (!response.ok || !ack?.accepted) {
            const reason = ack?.reason ?? `Turn intent failed (${response.status})`
            setOnlineError(reason)

            if (ack?.reason === 'STALE_VERSION' || ack?.reason === 'NOT_YOUR_TURN') {
              await refreshOnlineSnapshot()
            }

            return
          }

          if (ack?.snapshot) {
            setOnlineSnapshot(ack.snapshot)
          }

          setDraftAllocation(emptyAllocation())
        } catch (error) {
          setOnlineError(error instanceof Error ? error.message : 'Failed to submit turn intent.')
        } finally {
          setOnlineSubmitting(false)
        }
      })()

      return
    }

    if (currentPlayer.skippedTurns > 0) {
      startResolutionFlow()
      return
    }

    if (!allDiceAllocated(draftAllocation)) {
      return
    }

    startResolutionFlow(draftAllocation)
  }

  const callOnlineLifecycleAction = useCallback(
    async (action: 'RESIGN' | 'LEAVE' | 'REMATCH') => {
      const sessionId = onlineSessionId
      if (!sessionId || !multiplayerIdentity) {
        setOnlineError('You are not connected to an online session.')
        return
      }

      const endpoint =
        action === 'RESIGN'
          ? '/api/sessions/resign'
          : action === 'LEAVE'
            ? '/api/sessions/leave'
            : '/api/sessions/rematch'

      try {
        setOnlineLifecycleSubmitting(true)
        setOnlineError(null)

        const token = await getApiAccessToken()
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sessionId,
            clientRequestId: crypto.randomUUID(),
            ...(action === 'REMATCH' && unifiedPlayFeatureFlags.hybridRematchReplacementV1
              ? {
                  seatPlan: hybridSlotPlan,
                }
              : {}),
          }),
        })

        const raw = await response.text().catch(() => '')
        let ack: SessionLifecycleAck | null = null

        if (raw) {
          try {
            ack = JSON.parse(raw) as SessionLifecycleAck
          } catch {
            if (!response.ok) {
              throw new Error(`${action} failed (${response.status}): ${raw.slice(0, 120)}`)
            }

            throw new Error(`${action} endpoint returned non-JSON response.`)
          }
        }

        if (!response.ok || !ack?.accepted) {
          if (ack?.reason === 'REMATCH_SEAT_LOCKED') {
            setOnlineError('Cannot start rematch: one or more Human-only seats are not connected.')
          } else if (ack?.reason === 'REMATCH_INVALID_PLAN') {
            setOnlineError('Rematch seat plan is invalid. Refresh and try again.')
          } else {
            setOnlineError(ack?.reason ?? `${action} failed (${response.status}).`)
          }
          if (response.status === 409 || response.status === 403) {
            await refreshOnlineSnapshot()
          }
          return
        }

        if (action === 'LEAVE') {
          await detachOnlineSession()
          setOnlineStatusMessage('You left the online match.')
          dispatch({ type: 'NEW_GAME' })
          return
        }

        if (ack.snapshot) {
          setOnlineSnapshot(ack.snapshot)
        }

        if (action === 'RESIGN') {
          setOnlineStatusMessage('You resigned the current game.')
        } else {
          setOnlineStatusMessage('Rematch started.')
          setShowDebrief(false)
          setShowHumanWinCelebration(false)
          setDraftAllocation(emptyAllocation())
        }
      } catch (error) {
        setOnlineError(error instanceof Error ? error.message : `${action} failed.`)
      } finally {
        setOnlineLifecycleSubmitting(false)
      }
    },
    [
      detachOnlineSession,
      getApiAccessToken,
      hybridSlotPlan,
      multiplayerIdentity,
      onlineSessionId,
      refreshOnlineSnapshot,
      unifiedPlayFeatureFlags.hybridRematchReplacementV1,
    ],
  )

  const handleResign = useCallback(() => {
    if (!window.confirm('Resign this online game? This will immediately end the current game.')) {
      return
    }

    void callOnlineLifecycleAction('RESIGN')
  }, [callOnlineLifecycleAction])

  const handleLeaveMatch = useCallback(() => {
    if (!window.confirm('Leave this online match and return home?')) {
      return
    }

    void callOnlineLifecycleAction('LEAVE')
  }, [callOnlineLifecycleAction])

  const handlePlayAgain = useCallback(() => {
    void callOnlineLifecycleAction('REMATCH')
  }, [callOnlineLifecycleAction])

  const handleAllocatePreferred = () => {
    if (
      !currentPlayer ||
      currentPlayer.isAI ||
      currentPlayer.skippedTurns > 0 ||
      authoritativeState.winnerId ||
      isResolving
    ) {
      return
    }

    const preferred = currentPlayer.dicePool.reduce<Allocation>((next, die) => {
      if (die.color === 'blue') {
        next.move.push(die.id)
        return next
      }

      if (die.color === 'green') {
        next.claim.push(die.id)
        return next
      }

      next.sabotage.push(die.id)
      return next
    }, emptyAllocation())

    setDraftAllocation(preferred)
  }

  const handleNewGame = () => {
    clearResolutionTimers()
    setPlaybackStage('idle')
    setShowResolveAnimation(false)
    setResolveAnimationVariant('rolling')
    setShowDebrief(false)
    setOnlineError(null)
    setOnlineStatusMessage(null)
    onlineSessionGuardRef.current = null
    setOnlineSnapshot(null)
    setOnlineSessionId(null)
    setOnlineJoinSessionId('')
    setOnlineSubmitting(false)
    setOnlineLifecycleSubmitting(false)
    setQuickOnlineFlowActive(false)
    setIsVoyageAiThinking(false)
    setMatchStartStateTracked('IDLE')

    if (onlineRealtimeRef.current) {
      void onlineRealtimeRef.current.disconnect()
      onlineRealtimeRef.current = null
    }

    dispatch({ type: 'NEW_GAME' })
    voyageDispatch({ type: 'NEW_GAME' })
    navigate('/')
  }

  const matchStartStateCopy: Partial<Record<MatchStartState, { title: string; detail: string }>> = {
    LOCKING_PLAN: {
      title: 'Preparing your match...',
      detail: 'Saving your seat plan and checking availability.',
    },
    SEARCHING_PLAYERS: {
      title: 'Finding players...',
      detail: 'We will auto-fill AI if needed to keep startup fast.',
    },
    SEAT_UPDATE: {
      title: 'Seats updating',
      detail: 'Players are joining your match now.',
    },
    MATCH_FOUND: {
      title: 'Match found!',
      detail: 'Finalizing seats and loading game.',
    },
    AUTO_FILLING_AI: {
      title: 'No problem—adding AI captains',
      detail: 'Missing seats are being filled so you can start now.',
    },
    WAITING_USER_DECISION: {
      title: 'One seat still needs a player',
      detail: 'Choose to keep waiting or launch with AI.',
    },
    STARTING: {
      title: 'Launching match...',
      detail: 'Syncing final session state.',
    },
    ENTERED_MATCH: {
      title: 'Connected',
      detail: 'You are in the match.',
    },
    ERROR: {
      title: 'Could not start match',
      detail: 'Check your connection and try again.',
    },
  }

  const handleDownloadDebugLog = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      winnerId: authoritativeState.winnerId,
      winnerReason: authoritativeState.winnerReason,
      players: authoritativeState.players,
      turn: authoritativeState.turn,
      debugLog: authoritativeState.debugLog,
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `dice-odysseys-debug-${Date.now()}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  if (pathname === '/profile') {
    return (
      <div className="flex min-h-screen flex-col">
        <ProfilePage
          animationEnabled={animationEnabled}
          onAnimationEnabledChange={setAnimationEnabled}
        />
        <AppFooter />
      </div>
    )
  }

  if (pathname === '/about') {
    return (
      <div className="flex min-h-screen flex-col">
        <AboutPage />
        <AppFooter />
      </div>
    )
  }

  if (isOdysseyLorePath) {
    return (
      <div className="flex min-h-screen flex-col">
        <OdysseyLoreIndexPage />
        <AppFooter />
      </div>
    )
  }

  if (isTheOdysseyPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <TheOdysseyPage />
        <AppFooter />
      </div>
    )
  }

  if (isApologoiPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <ApologoiPage />
        <AppFooter />
      </div>
    )
  }

  if (isLotusEatersPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <LotusEatersPage />
        <AppFooter />
      </div>
    )
  }

  if (isCyclopsPolyphemusPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <CyclopsPolyphemusPage />
        <AppFooter />
      </div>
    )
  }

  if (isAeolusAndWindsPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <AeolusAndWindsPage />
        <AppFooter />
      </div>
    )
  }

  if (isLaestrygoniansPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <LaestrygoniansPage />
        <AppFooter />
      </div>
    )
  }

  if (isCircesIslandPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <CircesIslandPage />
        <AppFooter />
      </div>
    )
  }

  if (isUnderworldTiresiasPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <UnderworldTiresiasPage />
        <AppFooter />
      </div>
    )
  }

  if (isSirensScyllaCharybdisPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <SirensScyllaCharybdisPage />
        <AppFooter />
      </div>
    )
  }

  if (isReturnToIthacaPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <ReturnToIthacaPage />
        <AppFooter />
      </div>
    )
  }

  if (isSpaceRaceHowToPlayPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <SpaceRaceHowToPlayPage />
        <AppFooter />
      </div>
    )
  }

  if (isVoyageHomeHowToPlayPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <VoyageHomeHowToPlayPage />
        <AppFooter />
      </div>
    )
  }

  if (isMythicRevealHowToPlayPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <MythicRevealHowToPlayPage />
        <AppFooter />
      </div>
    )
  }

  if (isHowToPlayPath) {
    return (
      <div className="flex min-h-screen flex-col">
        <HowToPlayPage />
        <AppFooter />
      </div>
    )
  }

  if (pathname === '/opponents') {
    return (
      <div className="flex min-h-screen flex-col">
        <OpponentsPage />
        <AppFooter />
      </div>
    )
  }

  if (pathname === '/contact') {
    return (
      <div className="flex min-h-screen flex-col">
        <ContactPage />
        <AppFooter />
      </div>
    )
  }

  if (pathname === '/faq') {
    return (
      <div className="flex min-h-screen flex-col">
        <FaqPage />
        <AppFooter />
      </div>
    )
  }

  if (pathname === '/legal') {
    return (
      <div className="flex min-h-screen flex-col">
        <LegalPage />
        <AppFooter />
      </div>
    )
  }

  if (opponentBioSlug) {
    return (
      <div className="flex min-h-screen flex-col">
        <OpponentBioPage slug={opponentBioSlug} />
        <AppFooter />
      </div>
    )
  }

  if (gameSlugFromPath && !routedGame) {
    return <Navigate to="/" replace />
  }

  if (gameSlugFromPath && routedGame?.status === 'coming-soon') {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto flex w-full max-w-4xl flex-1 items-center p-6">
          <section className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 p-6 text-slate-100">
            <p className="text-sm uppercase tracking-wide text-cyan-300">Dice Odysseys</p>
            <h1 className="mt-1 text-3xl font-bold text-cyan-100">{routedGame.name}</h1>
            <p className="mt-2 text-sm text-slate-300">{routedGame.summary}</p>
            <p className="mt-3 rounded-lg border border-cyan-500/50 bg-cyan-900/20 px-3 py-2 text-sm text-cyan-100">
              This game is coming soon. Space Race is live now.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/"
                className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Home
              </Link>
              <Link
                to={`/games/${SPACE_RACE_GAME.slug}`}
                className="rounded-md border border-slate-500 px-4 py-2 text-sm font-semibold text-slate-100"
              >
                Play Space Race
              </Link>
            </div>
          </section>
        </div>
        <AppFooter />
      </div>
    )
  }

  if (pathname !== '/' && !gameSlugFromPath) {
    return <Navigate to="/" replace />
  }

  if (isSpaceRaceRoute && !authoritativeState.started) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto flex w-full max-w-4xl flex-1 items-center p-6">
          <section className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 p-6 text-slate-100">
            <p className="text-sm uppercase tracking-wide text-cyan-300">Dice Odysseys</p>
            <h1 className="mt-1 text-3xl font-bold text-cyan-100">Space Race</h1>
            <p className="mt-2 text-sm text-slate-300">
              Select your options on the home screen, then launch the game.
            </p>
            <div className="mt-4">
              <Link
                to="/"
                className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Go to Home Launcher
              </Link>
            </div>
          </section>
        </div>
        <AppFooter />
      </div>
    )
  }

  if (isVoyageHomeRoute && !authoritativeVoyageState.started) {
    console.debug('[voyage-home] route opened without started game state', {
      path: pathname,
      started: authoritativeVoyageState.started,
      currentPlayerIndex: authoritativeVoyageState.currentPlayerIndex,
      turn: authoritativeVoyageState.turn,
      round: authoritativeVoyageState.round,
    })

    return (
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto flex w-full max-w-4xl flex-1 items-center p-6">
          <section className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 p-6 text-slate-100">
            <p className="text-sm uppercase tracking-wide text-cyan-300">Dice Odysseys</p>
            <h1 className="mt-1 text-3xl font-bold text-cyan-100">Voyage Home</h1>
            <p className="mt-2 text-sm text-slate-300">
              Choose local options on the home screen, then launch your voyage.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/"
                className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Go to Home Launcher
              </Link>
              <Link
                to="/games/voyage-home/how-to-play"
                className="rounded-md border border-slate-500 px-4 py-2 text-sm font-semibold text-slate-100"
              >
                Read How to Play
              </Link>
            </div>
          </section>
        </div>
        <AppFooter />
      </div>
    )
  }

  if (isMythicRevealRoute && !authoritativeMythicState.started) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto flex w-full max-w-4xl flex-1 items-center p-6">
          <section className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 p-6 text-slate-100">
            <p className="text-sm uppercase tracking-wide text-cyan-300">Dice Odysseys</p>
            <h1 className="mt-1 text-3xl font-bold text-cyan-100">Mythic Reveal</h1>
            <p className="mt-2 text-sm text-slate-300">
              Choose Instant Adventure on the home screen, then launch your prophecy duel.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/"
                className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Go to Home Launcher
              </Link>
              <Link
                to="/games/mythic-reveal/how-to-play"
                className="rounded-md border border-slate-500 px-4 py-2 text-sm font-semibold text-slate-100"
              >
                Read How to Play
              </Link>
            </div>
          </section>
        </div>
        <AppFooter />
      </div>
    )
  }

  if (pathname === '/') {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center p-6">
          <div className="rounded-2xl border border-slate-700 bg-slate-950/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/assets/branding/dice-odyssey-logo.png"
                alt="Dice Odysseys logo"
                className="h-20 w-20 rounded-md border border-slate-700 object-cover"
              />
              <div className="flex flex-col">
                <h1 className="text-[2.1rem] font-bold text-cyan-200">Dice Odysseys</h1>
              </div>
            </div>

            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-md border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100 md:hidden"
              onClick={() => setHomeNavOpen((open) => !open)}
              aria-expanded={homeNavOpen}
              aria-controls="home-primary-nav"
              aria-label="Toggle navigation menu"
            >
              <span className="flex w-4 flex-col gap-1" aria-hidden="true">
                <span className="h-0.5 w-full bg-slate-100" />
                <span className="h-0.5 w-full bg-slate-100" />
                <span className="h-0.5 w-full bg-slate-100" />
              </span>
              {homeNavOpen ? 'Close' : 'Menu'}
            </button>

            <div className="hidden items-center gap-2 md:flex">
              <Link
                to="/profile"
                className="rounded-md border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100"
              >
                {isAuthenticated ? 'Your Profile' : 'Log In'}
              </Link>
              <Link
                to="/opponents"
                className="rounded-md border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100"
              >
                Opponents
              </Link>
              <Link
                to="/about"
                className="rounded-md border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100"
              >
                About
              </Link>
              <Link
                to="/how-to-play"
                className="rounded-md border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100"
              >
                How to Play
              </Link>
              <Link
                to="/odyssey"
                className="rounded-md border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100"
              >
                Odyssey Lore
              </Link>
            </div>

            {homeNavOpen ? (
              <div
                id="home-primary-nav"
                className="grid w-full gap-2 border-t border-slate-700 pt-3 md:hidden"
              >
                <Link
                  to="/profile"
                  className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100"
                  onClick={() => setHomeNavOpen(false)}
                >
                  {isAuthenticated ? 'Your Profile' : 'Log In'}
                </Link>
                <Link
                  to="/opponents"
                  className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100"
                  onClick={() => setHomeNavOpen(false)}
                >
                  Opponents
                </Link>
                <Link
                  to="/about"
                  className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100"
                  onClick={() => setHomeNavOpen(false)}
                >
                  About
                </Link>
                <Link
                  to="/how-to-play"
                  className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100"
                  onClick={() => setHomeNavOpen(false)}
                >
                  How to Play
                </Link>
                <Link
                  to="/odyssey"
                  className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100"
                  onClick={() => setHomeNavOpen(false)}
                >
                  Odyssey Lore
                </Link>
              </div>
            ) : null}
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="space-y-4">
          <div className="relative">
            <img
              src="/assets/branding/hero-banner.png"
              alt="Dice Odysseys hero banner"
              className="h-auto w-full rounded-xl border border-slate-700 object-cover"
            />
            <p className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-slate-950/70 px-3 py-1 text-center text-base text-slate-100 backdrop-blur-sm">
              A dice-powered race for cosmic MacGuffins.
            </p>
          </div>

          <section className="rounded-xl border border-cyan-500/50 bg-cyan-950/20 p-4">
            <div className="mb-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-lg font-semibold text-cyan-100">Choose your game</h2>
                <p className="text-sm text-cyan-50/90">Dice Odysseys now supports multiple games.</p>
              </div>
              <div className="mt-2 grid gap-2 md:grid-cols-3">
                {GAME_CATALOG.map((game) => {
                  const isSelected = selectedGameSlug === game.slug
                  const isActive = game.status === 'active'
                  return (
                    <button
                      key={game.slug}
                      type="button"
                      className={`rounded-lg border px-3 py-2 text-left ${
                        isSelected
                          ? 'border-cyan-300/90 bg-cyan-900/40 text-cyan-50'
                          : 'border-slate-400/70 bg-slate-900/60 text-slate-100'
                      } ${!isActive ? 'opacity-85' : ''}`}
                      onClick={() => setSelectedGameSlug(game.slug)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{game.name}</p>
                        {!isActive ? (
                          <span className="rounded border border-amber-300/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-100">
                            Coming Soon
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs">{game.summary}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-lg font-semibold text-cyan-100">Choose your next mission</h2>
              <p className="text-sm text-cyan-50/90">Pick your mode, configure, and start playing...</p>
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-3">
              <button
                type="button"
                className={`rounded-lg border px-4 py-3 text-left ${
                  homeStartMode === 'INSTANT'
                    ? 'border-cyan-300/90 bg-cyan-900/40 text-cyan-50'
                    : 'border-slate-400/70 bg-slate-900/60 text-slate-100'
                }`}
                onClick={() => handleSelectHomeStartMode('INSTANT')}
                disabled={selectedGame.status !== 'active'}
              >
                <p className="text-sm font-semibold">Instant Adventure</p>
                <p className="mt-1 text-xs">Single player vs AI opponents.</p>
              </button>

              <button
                type="button"
                className={`rounded-lg border px-4 py-3 text-left ${
                  homeStartMode === 'HOTSEAT'
                    ? 'border-cyan-300/90 bg-cyan-900/40 text-cyan-50'
                    : 'border-slate-400/70 bg-slate-900/60 text-slate-100'
                }`}
                onClick={() => handleSelectHomeStartMode('HOTSEAT')}
                disabled={selectedGame.status !== 'active' || !hotseatModeAllowedForSelectedGame}
              >
                <p className="text-sm font-semibold">Hotseat Multiplayer</p>
                <p className="mt-1 text-xs">Local turn-by-turn multiplayer.</p>
              </button>

              <button
                type="button"
                className={`rounded-lg border px-4 py-3 text-left ${
                  homeStartMode === 'ONLINE'
                    ? 'border-cyan-300/90 bg-cyan-900/40 text-cyan-50'
                    : 'border-slate-400/70 bg-slate-900/60 text-slate-100'
                }`}
                onClick={() => handleSelectHomeStartMode('ONLINE')}
                disabled={selectedGame.status !== 'active' || !onlineModeAllowedForSelectedGame}
              >
                <p className="text-sm font-semibold">Online Match</p>
                <p className="mt-1 text-xs">Find others for online play.</p>
              </button>
            </div>

            {!multiplayerEligibility.eligible && (
              <p className="mt-2 text-xs text-slate-300">Log in to enable Online Match. (It's Free!)</p>
            )}
            {homeModeHint && (
              <p className="mt-2 rounded-md border border-amber-400/50 bg-amber-950/30 px-2 py-1.5 text-xs text-amber-100">
                {homeModeHint}
              </p>
            )}
            {selectedGame.status !== 'active' && (
              <p className="mt-2 rounded-md border border-amber-400/50 bg-amber-950/30 px-2 py-1.5 text-xs text-amber-100">
                {selectedGame.name} is coming soon. Select Space Race to play now.
              </p>
            )}
            {selectedGame.status === 'active' && !hotseatModeAllowedForSelectedGame && (
              <p className="mt-2 rounded-md border border-cyan-400/50 bg-cyan-950/30 px-2 py-1.5 text-xs text-cyan-100">
                Mythic Reveal currently supports Instant Adventure only.
              </p>
            )}
          </section>
          {selectedGame.status === 'active' && homeStartMode === 'INSTANT' && (
            <section className="grid gap-3 lg:grid-cols-4">
              {selectedGame.slug !== 'mythic-reveal' && (
                <label className="flex flex-col gap-1 text-sm text-slate-200">
                  AI Difficulty
                  <select
                    className="rounded-md border border-slate-600 bg-slate-900 p-2"
                    value={difficulty}
                    onChange={(event) => setDifficulty(event.target.value as Difficulty)}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                  </select>
                </label>
              )}

              <label className="flex flex-col gap-1 text-sm text-slate-200">
                Your Name
                <input
                  className="rounded-md border border-slate-600 bg-slate-900 p-2"
                  value={humanName}
                  onChange={(event) => setHumanName(event.target.value)}
                />
              </label>

              {selectedGame.slug !== 'mythic-reveal' && (
                <label className="flex flex-col gap-1 text-sm text-slate-200">
                  AI Opponents
                  <select
                    className="rounded-md border border-slate-600 bg-slate-900 p-2"
                    value={aiCount}
                    onChange={(event) => setAiCount(Number(event.target.value))}
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                  </select>
                </label>
              )}

              {selectedGame.slug === 'mythic-reveal' && (
                <label className="flex flex-col gap-1 text-sm text-slate-200">
                  Rival Profile
                  <select
                    className="rounded-md border border-slate-600 bg-slate-900 p-2"
                    value={mythicAiProfile}
                    onChange={(event) => setMythicAiProfile(event.target.value as MythicRevealAiProfile)}
                  >
                    <option value="circe">Circe</option>
                    <option value="poly">Poly</option>
                  </select>
                </label>
              )}
            </section>
          )}

          {selectedGame.status === 'active' && hotseatModeAllowedForSelectedGame && homeStartMode === 'HOTSEAT' && (
            <section className="grid gap-3 lg:grid-cols-4">
              <label className="flex flex-col gap-1 text-sm text-slate-200">
                Players
                <select
                  className="rounded-md border border-slate-600 bg-slate-900 p-2"
                  value={hotseatCount}
                  onChange={(event) => setHotseatCount(Number(event.target.value))}
                >
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={4}>4</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-sm text-slate-200 md:col-span-2">
                Player Names (comma-separated)
                <input
                  className="rounded-md border border-slate-600 bg-slate-900 p-2"
                  value={hotseatNames}
                  onChange={(event) => setHotseatNames(event.target.value)}
                  placeholder="Capt1, Capt2"
                />
              </label>
            </section>
          )}

          {selectedGame.status === 'active' && homeStartMode === 'ONLINE' && onlineModeAllowedForSelectedGame && (
            <section className="space-y-3 rounded-md border border-slate-700 bg-slate-900/60 p-3 text-xs text-slate-200">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2 rounded border border-slate-700 bg-slate-950/40 p-2">
                  <p className="font-semibold text-cyan-200">Waiting humans</p>
                  {availableNowPlayers.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {availableNowPlayers.map((seat) => (
                        <button
                          key={`waiting-human-${seat.userId}`}
                          type="button"
                          className="flex w-full items-center gap-2 rounded border border-slate-700 px-2 py-1 text-left transition hover:border-cyan-400/70 disabled:opacity-50"
                          onClick={() => {
                            void handleSelectWaitingHuman(seat)
                          }}
                          disabled={!multiplayerEligibility.eligible || onlineLifecycleSubmitting || onlineSubmitting}
                        >
                          <img
                            src={getPlayerAvatarSrc(seat.avatarKey)}
                            alt={`${seat.displayName} avatar`}
                            className="h-7 w-7 rounded border border-slate-600 object-cover"
                            onError={withAvatarFallback}
                          />
                          <span className="truncate text-sm">{seat.displayName}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">No waiting players right now.</p>
                  )}
                </div>

                <div className="space-y-2 rounded border border-slate-700 bg-slate-950/40 p-2">
                  <p className="font-semibold text-cyan-200">AI opponents</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {AI_CHARACTERS.slice(0, 6).map((aiCharacter) => (
                      <button
                        key={`online-ai-${aiCharacter.slug}`}
                        type="button"
                        className="flex w-full items-center gap-2 rounded border border-slate-700 px-2 py-1 text-left transition hover:border-cyan-400/70 disabled:opacity-50"
                        onClick={() => {
                          void handleStartOnlineAiMatch(aiCharacter.slug)
                        }}
                        disabled={!multiplayerEligibility.eligible || onlineLifecycleSubmitting || onlineSubmitting}
                      >
                        <img
                          src={aiCharacter.thumbnailSrc}
                          alt={`${aiCharacter.shortName} thumbnail`}
                          className="h-7 w-7 rounded border border-slate-600 object-cover"
                          onError={withOpponentThumbnailFallback}
                        />
                        <span className="truncate text-sm">{aiCharacter.shortName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
                {!isAuthenticated && (
                  <Link
                    to="/profile"
                    className="rounded-md border border-cyan-400 bg-cyan-900/30 px-4 py-2 text-sm font-semibold text-cyan-100"
                  >
                    Log In for Online Match
                  </Link>
                )}
              </div>
            </section>
          )}

          {selectedGame.status === 'active' && (homeStartMode === 'INSTANT' || homeStartMode === 'HOTSEAT') && (
            <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
              <button
                type="button"
                className="rounded-md bg-cyan-500 px-5 py-2 font-semibold text-slate-950 lg:whitespace-nowrap"
                onClick={handleStart}
                disabled={isOnlineMode || selectedGame.status !== 'active'}
              >
                Start {selectedGame.name}
              </button>
            </div>
          )}


          {selectedGame.status === 'active' && homeStartMode === 'ONLINE' && onlineModeAllowedForSelectedGame && mode === 'multiplayer' && (onlineStatusMessage || onlineError || onlineSessionId || matchStartState !== 'IDLE') && (
            <div className="mt-3 space-y-2 rounded-md border border-slate-700 bg-slate-900/60 px-3 py-2 text-xs text-slate-200">
              {matchStartState !== 'IDLE' && matchStartStateCopy[matchStartState] && (
                <div className="rounded-md border border-cyan-400/40 bg-cyan-900/20 px-2 py-1.5">
                  <p className="font-semibold text-cyan-100">{matchStartStateCopy[matchStartState]?.title}</p>
                  <p className="mt-0.5 text-cyan-200/90">{matchStartStateCopy[matchStartState]?.detail}</p>
                </div>
              )}
              {onlineWaitState === 'WAITING_DECISION' && isWaitingForPlayersMessage && (
                <div className="flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:items-center">
                  <button
                    type="button"
                    className="rounded-md border border-cyan-300 px-2 py-1 text-[11px] font-semibold text-cyan-100"
                    onClick={handleStartWithAiFallback}
                  >
                    Instant Adventure
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-500 px-2 py-1 text-[11px] font-semibold text-slate-100"
                    onClick={handleKeepWaitingQuickOnline}
                  >
                    Keep waiting
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-500 px-2 py-1 text-[11px] font-semibold text-slate-100 disabled:opacity-50"
                    onClick={() => {
                      void refreshOnlineSnapshot()
                    }}
                    disabled={!onlineSessionId}
                  >
                    Refresh Snapshot
                  </button>
                  <p className="text-cyan-200 xl:ml-1" role="status" aria-live="polite">
                    {onlineStatusMessage}
                  </p>
                </div>
              )}
              {onlineWaitState === 'WAITING_DECISION' && !isWaitingForPlayersMessage && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-cyan-300 px-2 py-1 text-[11px] font-semibold text-cyan-100"
                    onClick={handleStartWithAiFallback}
                  >
                    Instant Adventure
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-500 px-2 py-1 text-[11px] font-semibold text-slate-100"
                    onClick={handleKeepWaitingQuickOnline}
                  >
                    Keep waiting
                  </button>
                </div>
              )}
              {onlineSessionId && (debugEnabled || !(onlineWaitState === 'WAITING_DECISION' && isWaitingForPlayersMessage)) && (
                <div className="flex flex-wrap items-center gap-2">
                  {debugEnabled && <p>Online session: {onlineSessionId}</p>}
                  {debugEnabled && (
                    <button
                      type="button"
                      className="rounded-md border border-slate-500 px-2 py-1 text-[11px] font-semibold text-slate-100"
                      onClick={() => {
                        void handleCopySessionId()
                      }}
                    >
                      Copy
                    </button>
                  )}
                  {!(onlineWaitState === 'WAITING_DECISION' && isWaitingForPlayersMessage) && (
                    <button
                      type="button"
                      className="rounded-md border border-slate-500 px-2 py-1 text-[11px] font-semibold text-slate-100 disabled:opacity-50"
                      onClick={() => {
                        void refreshOnlineSnapshot()
                      }}
                      disabled={!onlineSessionId}
                    >
                      Refresh Snapshot
                    </button>
                  )}
                </div>
              )}
              {onlineStatusMessage && !isWaitingForPlayersMessage && (
                <p
                  className={
                    isOnlineStatusWarning
                      ? 'rounded-md border border-amber-400/70 bg-amber-900/30 px-2 py-1 font-semibold text-amber-100'
                      : 'text-cyan-200'
                  }
                  role="status"
                  aria-live="polite"
                >
                  {onlineStatusMessage}
                </p>
              )}
              {onlineError && <p className="text-rose-300">{onlineError}</p>}
            </div>
          )}


          {selectedGame.status === 'active' && homeStartMode === 'ONLINE' && onlineModeAllowedForSelectedGame && mode === 'multiplayer' && SHOW_DEBUG_CONTROLS && (
            <section className="mt-4 space-y-2 rounded-md border border-slate-700 bg-slate-900/50 p-3 text-xs text-slate-300">
              <p className="font-semibold text-slate-200">Temporary Debug (remove later)</p>
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                <div className="flex w-full items-center gap-2 lg:max-w-sm">
                  <input
                    className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-sm"
                    value={onlineJoinSessionId}
                    onChange={(event) => setOnlineJoinSessionId(event.target.value)}
                    placeholder="Advanced (debug): Session ID"
                  />
                  <button
                    type="button"
                    className="rounded-md border border-slate-500 px-3 py-2 text-sm font-semibold text-slate-100 disabled:opacity-50"
                    onClick={() => {
                      void handleJoinOnlineMatch()
                    }}
                    disabled={!multiplayerEligibility.eligible}
                  >
                    Join ID (debug)
                  </button>
                </div>

                <label className="flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900/60 p-2 text-sm text-slate-200 lg:w-fit">
                  <input
                    type="checkbox"
                    checked={debugEnabled}
                    onChange={(event) => setDebugEnabled(event.target.checked)}
                  />
                  Enable logging
                </label>
              </div>
            </section>
          )}
            </div>

            <aside className="grid gap-3 xl:content-start">
              {featuredHomeOpponent && (
                <article className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
                  <h2 className="text-sm font-semibold text-cyan-200">Featured Opponent</h2>
                  <div className="mt-2 flex items-center gap-2">
                    <img
                      src={featuredHomeOpponent.thumbnailSrc}
                      alt={`${featuredHomeOpponent.fullName} thumbnail`}
                      className="h-14 w-14 rounded border border-slate-600 object-cover"
                      onError={withOpponentThumbnailFallback}
                    />
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100">{featuredHomeOpponent.fullName}</p>
                        <p className="text-[11px] text-slate-400">{featuredHomeOpponent.phraseDescription}</p>
                      </div>
                      <Link
                        to={`/opponents/${featuredHomeOpponent.slug}`}
                        className="inline-flex shrink-0 rounded border border-slate-600 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:border-slate-500"
                      >
                        Full bio
                      </Link>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-300">{featuredHomeOpponent.longDescription}</p>
                </article>
              )}

              <article className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
                <ul className="space-y-2">
                  {homeTestimonials.map((item) => (
                    <li key={item.author} className="rounded border border-slate-700 bg-slate-950/40 p-2">
                      <p className="text-xs text-cyan-200">“{item.quote}”</p>
                      <p className="mt-1 text-[11px] font-semibold text-cyan-200">— {item.author}</p>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="rounded-lg border border-slate-700 bg-slate-900/70 p-3">
                <h2 className="text-sm font-semibold text-cyan-200">Help Shape Future Games</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Share feedback, report ideas, or tell us what game themes you want to see next in Dice Odysseys.
                </p>
                <div className="mt-2">
                  <Link
                    to="/contact"
                    className="inline-flex rounded border border-slate-600 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:border-slate-500"
                  >
                    Send Feedback
                  </Link>
                </div>
              </article>

              <Link
                to="/the-odyssey"
                className="group block overflow-hidden rounded-lg border border-slate-700 bg-slate-900/70 transition-colors hover:border-cyan-400/70"
              >
                <img
                  src="/assets/odyssey/epic.jpg"
                  alt="The mythic journey of Odysseus"
                  className="h-24 w-full object-cover opacity-80 transition group-hover:opacity-100"
                />
                <div className="p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">Featured guide</p>
                  <h2 className="mt-1 text-sm font-semibold text-cyan-100">The Odyssey: A Journey Home</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-300">
                    Discover the epic&apos;s story, characters, themes, and enduring literary legacy.
                  </p>
                  <span className="mt-2 inline-flex text-[11px] font-semibold text-cyan-200 group-hover:underline">
                    Read the complete guide →
                  </span>
                </div>
              </Link>
            </aside>
          </div>
          <section className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-cyan-100">Featured links</h2>
              <p className="text-sm text-slate-400">A few outside projects worth a look.</p>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-4">
              {HOME_PROMO_CARDS.map((card) => (
                <a
                  key={card.title}
                  href={card.href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex h-full flex-col rounded-xl border border-slate-700 bg-gradient-to-b from-slate-900/90 to-slate-950/90 p-4 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-cyan-400/70 hover:shadow-lg hover:shadow-cyan-950/20"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-slate-50 group-hover:text-cyan-100">
                      {card.title}
                    </h3>
                    <span className="rounded-full border border-cyan-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                      Visit
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{card.description}</p>
                </a>
              ))}
            </div>
          </section>
          </div>
        </div>
        <AppFooter />
      </div>
    )
  }

  if (isVoyageHomeRoute) {
    return (
      <>
        <div className="flex min-h-screen flex-col">
          <VoyageHomePage
            state={authoritativeVoyageState}
            showWinCelebration={showVoyageWinCelebration}
            prefersReducedMotion={prefersReducedMotion}
            winConfetti={humanWinConfetti}
            isAiThinking={isVoyageAiThinking}
            isRollAnimating={isVoyageRollAnimating}
            showAiTurnGate={voyageAiTurnGate}
            autoPlayAiTurns={voyageAutoPlayAiTurns}
            onSetAutoPlayAiTurns={setVoyageAutoPlayAiTurns}
            onContinueAiTurn={() => setVoyageAiTurnGate(false)}
            onRoll={handleVoyageRoll}
            onHold={handleVoyageHold}
            onCurse={handleVoyageCurse}
            onNewGame={handleVoyageNewGame}
          />
          <AppFooter />
        </div>
        <ResolveDiceAnimation
          active={isVoyageRollAnimating}
          playerName={voyageRollAnimationPlayerName ?? voyageCurrentPlayer?.name}
          variant="rolling"
          prefersReducedMotion={prefersReducedMotion}
          diceCount={1}
          fixedColor={voyageRollAnimationDieColor}
          resolvedValues={
            isVoyageRollAnimating &&
            authoritativeVoyageState.lastRoll &&
            voyageRollAnimationPlayerId &&
            authoritativeVoyageState.lastRoll.playerId === voyageRollAnimationPlayerId
              ? [authoritativeVoyageState.lastRoll.value]
              : undefined
          }
        />
        <ResolveDiceAnimation
          active={isVoyageShipwreckAnimating}
          playerName={voyageShipwreckPlayerName}
          variant="shipwreck"
          prefersReducedMotion={prefersReducedMotion}
        />
      </>
    )
  }

  if (isMythicRevealRoute) {
    return (
      <>
        <div className="flex min-h-screen flex-col">
          <MythicRevealPage
            state={authoritativeMythicState}
            showWinCelebration={showMythicWinCelebration}
            prefersReducedMotion={prefersReducedMotion}
            winConfetti={humanWinConfetti}
            isAiThinking={isMythicAiThinking}
            sabotageHitTargetFace={mythicSabotageHitTargetFace}
            sabotageHitPlayerId={mythicSabotageHitPlayerId}
            sabotageHitToken={mythicSabotageHitToken}
            onRoll={handleMythicRoll}
            onReveal={handleMythicReveal}
            onSabotage={handleMythicSabotage}
            onEndTurn={handleMythicEndTurn}
            onNewGame={handleMythicNewGame}
            onBackToHome={handleMythicBackToHome}
          />
          <AppFooter />
        </div>
        <ResolveDiceAnimation
          active={isMythicRollAnimating}
          playerName={mythicRollAnimationPlayerName ?? mythicCurrentPlayer?.name}
          variant="rolling"
          prefersReducedMotion={prefersReducedMotion}
          diceCount={6}
          fixedColor={mythicRollAnimationDieColor}
          resolvedValues={isMythicRollAnimating ? authoritativeMythicState.pendingRoll?.dice : undefined}
        />
      </>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <DndProvider backend={dndBackend} options={dndBackendOptions}>
        <SpaceRacePage
          authoritativeState={authoritativeState}
          currentRound={currentRound}
          currentPlayer={currentPlayer}
          winnerName={winnerName}
          winnerPlayer={winnerPlayer}
          postGameNarrative={postGameNarrative}
          turnResolutionRoundRecap={turnResolutionRoundRecap}
          latestHumanTurnResolution={latestHumanTurnResolution}
          activeOpponents={activeOpponents}
          helpOpen={helpOpen}
          isOnlineMode={isOnlineMode}
          isOnlineActivePlayer={isOnlineActivePlayer}
          isOnlineStatusWarning={isOnlineStatusWarning}
          onlineStatusMessage={onlineStatusMessage}
          onlineError={onlineError}
          onlineSessionId={onlineSessionId}
          onlineSnapshot={onlineSnapshot}
          onlineLifecycleSubmitting={onlineLifecycleSubmitting}
          onlineSubmitting={onlineSubmitting}
          playerAvatarKeyByPlayerId={isOnlineMode ? onlineHumanAvatarByPlayerId : undefined}
          draftAllocation={draftAllocation}
          isResolving={isResolving}
          playbackStage={playbackStage}
          resolvingMessage={resolvingMessage}
          mode={mode}
          singlePlayerAiTurnGate={singlePlayerAiTurnGate}
          singlePlayerAutoContinueAiTurns={singlePlayerAutoContinueAiTurns}
          showDebrief={showDebrief}
          showResolveAnimation={showResolveAnimation}
          resolveAnimationVariant={resolveAnimationVariant}
          showHumanWinCelebration={showHumanWinCelebration}
          prefersReducedMotion={prefersReducedMotion}
          humanWinConfetti={humanWinConfetti}
          unifiedPlayHybridRematchEnabled={unifiedPlayFeatureFlags.hybridRematchReplacementV1}
          onToggleHelp={() => setHelpOpen((value) => !value)}
          onLeaveOrNewGame={isOnlineMode ? handleLeaveMatch : handleNewGame}
          onToggleDebrief={() => setShowDebrief((value) => !value)}
          onPlayAgain={handlePlayAgain}
          onLeaveMatch={handleLeaveMatch}
          onResign={handleResign}
          onAllocatePreferred={handleAllocatePreferred}
          onAllocationChange={setDraftAllocation}
          onSubmitTurn={handleEndTurn}
          onResetAllocation={() => setDraftAllocation(emptyAllocation())}
          onSetAutoPlayAiTurns={setSinglePlayerAutoContinueAiTurns}
          onContinueAiTurn={() => setSinglePlayerAiTurnGate(false)}
          onDownloadDebugLog={handleDownloadDebugLog}
        />
      </DndProvider>
      <AppFooter />
    </div>
  )
}

export default App
