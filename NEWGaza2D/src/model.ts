export type EquipmentKind = 'excavator' | 'bulldozer' | 'truck';
export interface GameState { clockAnchor?: import('./game-clock').ClockAnchor }
export type Category = 'equipment' | 'industry' | 'housing' | 'farm' | 'commerce' | 'leisure' | 'services';
export type Orientation = 0 | 1 | 2 | 3;
export interface BuildingDef { id: string; name: string; category: Category; floors: number; cost: number; duration: number; income: number }
export interface ProjectDef { id: string; name: string; cost: number; duration: number; prerequisite?: string; income: number; period: number }
export interface Plot { id: number; x: number; y: number; layoutId?: string; status: 'rubble' | 'empty' | 'building' | 'built'; buildingId: string; orientation: Orientation; startedAt: number; endsAt: number; incomeAt: number; paidCost?: number; accelerated?: boolean; incomeFactor?: number }
export interface ProjectState { id: string; status: 'idle' | 'building' | 'ready' | 'complete'; startedAt: number; endsAt: number; incomeAt: number; gemRewarded?: boolean }
export type Difficulty = 'easy' | 'medium' | 'hard';
export interface GameState { campaignVersion?: 1; /** undefined = legacy campaign, null = first district not yet committed */ campaignStart?: string | null }
export interface RoadPreparation { unitId: string; warehouseId: number; route: [number,number][]; sandEnd: number; aggregateEnd: number; asphaltStart: number; dozerReturnEnd: number }
export interface RoadWork { roadId: string; roadIds?: string[]; factoryId: number; machineId: string; start: number; arrival: number; workEnd: number; returnEnd: number; route: [number,number][]; preparation?: RoadPreparation }
export interface DistrictState { id: string; unlocked: boolean; claimed: boolean; plots: Plot[]; projects: ProjectState[]; camera: { x: number; y: number; zoom: number } | null; difficulty?: Difficulty; difficultyChosen?: boolean; pavedRoads?: string[]; roadWorks?: RoadWork[]; celebrated?: boolean; completionRewarded?: boolean; restartCount?: number; replayRewardClaimed?: boolean }
export interface Unit { id: string; kind: EquipmentKind; level: number; purchasePrice: number; depotIds?: Record<string, number>; home?: { districtId: string; warehouseId: number } }
export interface Job { id: string; districtId: string; plotId: number; unitIds: string[]; start: number; arrival: number; workEnd: number; returnEnd: number; cleared: boolean; value: number; originPlotId: number; departureAt?: number; returnStartAt?: number; recyclingPlotId?: number; toolsReturnEnd?: number; unloadAt?: number; unloadStartAt?: number; unloadEnd?: number; unloadQueueDistance?: number; truckHomeDepartureAt?: number; travelSpeed?: number; delivered?: boolean; insideUnloading?: boolean }
export interface WheelReward { coins:number; gems:number; iron:number; wood:number; concrete:number }
export interface GameState { version: 1; clearingTimerVersion?: 1; timerProfile?: 'normal' | 'minute-test' | 'test-30s' | 'production-v2' | 'production-v3'; balanceVersion?: 1; incomeTimerVersion?: 1 | 2 | 3; reconstructionVersion?: 1; flagBuildingVersion?: 1; coins: number; gems: number; inventory: { concrete: number; iron: number; wood: number; other: number; value: number }; units: Unit[]; jobs: Job[]; districts: DistrictState[]; currentDistrict: string | null; lastSeen: number; sequence: number; expansionVersion?: number; pavers?: {id:string;cost:number}[]; wheel?: {nextAt:number; result:number; startedAt:number; bonus?: boolean; cooldownMs?:number; prizeVersion?:1|2|3; prize?:WheelReward}; exchanges?: string[]; ads?: import('./ads/ledger').AdLedger }
export type Action =
 | { type: 'enter'; districtId: string }
 | { type: 'map' }
 | { type: 'place'; plotId: number; buildingId: string; orientation: Orientation; accelerate?: boolean }
 | { type: 'accelerateBuilding'; plotId: number; expectedStartedAt: number }
 | { type: 'rotateBuilding'; plotId: number; orientation?: Orientation }
 | { type: 'sellBuilding' | 'removeBuilding'; plotId: number; expected?: { buildingId: string; startedAt: number } }
 | { type: 'buy'; kind: EquipmentKind }
 | { type: 'upgrade'; unitId: string }
 | { type: 'clear'; plotId: number }
 | { type: 'sell' }
 | { type: 'project'; projectId: string }
 | { type: 'collectProject'; projectId: string }
 | { type: 'collectBuilding'; plotId: number }
 | { type: 'collectAllIncome' }
 | { type: 'claim' }
  | { type: 'difficulty'; difficulty: Difficulty }
  | { type: 'restartDistrict'; districtId: string; expectedRun: number; difficulty: Difficulty }
  | { type: 'buyPaver' }
  | { type: 'pave'; roadId: string }
  | { type: 'spin' }
  | { type: 'exchange'; pack: number; requestId: string }
  | { type: 'celebrated' }
 | { type: 'camera'; camera: { x: number; y: number; zoom: number } };
export interface GameAPI { state: GameState; storageError: string | null; dispatch(action: Action): void; subscribe(fn: () => void): () => void; tick(now?: number): void; exportSave(): string }
