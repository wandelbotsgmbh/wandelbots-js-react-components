# Public names

Every name that the library exports, the entry points that export it, and why it is public. Generated from `etc/api-extractor/*.api.md` by `pnpm run api:names`; reasons that the script cannot find itself are in `scripts/publicNames.ts`.

| Name | Entry points | Why it is public |
| --- | --- | --- |
| `ActivationSwitch` | `.`, `/core`, `/RobotHeader` | A part |
| `ActivationSwitchOfSessionProps` | `.`, `/core`, `/RobotHeader` | The props of a part |
| `addRecentSearch` | `/search` | Keeps a search that opened a result, for an app with a search UI of its own |
| `APP_STORE_APP` | `/search` | The App Store as a NOVA app, for an app that builds its own app list or links to it |
| `AppHeader` | `.`, `/core` | A part |
| `AppHeaderProps` | `.`, `/core` | The props of a part |
| `AppItem` | `.`, `/core`, `/RobotHeader` | A type that a public member needs |
| `appLink` | `/search` | The address that a link of a search index leads to, for an app that opens it its own way |
| `appOfDefinition` | `/search` | The NOVA app of an app definition, for an app that reads the definitions itself |
| `AppScope` | `/search` | A type that a public member needs |
| `AxisControlComponentColors` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `BASE_AVAILABLE_APPS` | `/search` | The apps that everyone may open, for an app that guards its own pages |
| `canAccessApp` | `/search` | Whether the user may open an app by its rights, for an app that guards its own pages |
| `canOpenApp` | `/search` | Whether the user may open an app, for an app that shows or hides a link to it |
| `Capability` | `/search` | A part |
| `CapabilityEntry` | `/search` | A type that a public member needs |
| `CapabilityName` | `/search` | The name of a right, as `hasCapability` takes it |
| `checkSearchIndex` | `/search` | Checks a search index by its schema, for an app's tests or build |
| `CollisionSceneRenderer` | `.`, `/3d` | A part |
| `ConnectedMotionGroup` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `ConnectedMotionGroupOptions` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `ConnectionLogger` | `.`, `/core`, `/session`, `/nats` | A type that a public member needs |
| `ConnectionQuality` | `.`, `/core`, `/RobotHeader` | A type that a public member needs |
| `ConnectionWarning` | `.`, `/core`, `/RobotHeader` | A part |
| `ConnectionWarningProps` | `.`, `/core`, `/RobotHeader` | The props of a part |
| `ConnectionWarningState` | `.`, `/core`, `/RobotHeader` | A type that a public member needs |
| `ControllerStateSource` | `.`, `/core`, `/session`, `/nats` | A type that a public member needs |
| `ControllerStateStream` | `.`, `/core`, `/session` | A type that a public member needs |
| `createSearchIndexLoader` | `/search` | Reads the apps' search indexes, for an app with a search of its own |
| `CurrentPose` | `.`, `/core`, `/CurrentPose` | A part |
| `CurrentPoseBar` | `.`, `/core`, `/CurrentPoseBar` | A part |
| `CurrentPoseBarProps` | `.`, `/core`, `/CurrentPoseBar` | The props of a part |
| `CurrentPoseBarState` | `.`, `/core`, `/CurrentPoseBar` | A type that a public member needs |
| `CurrentPoseProps` | `.`, `/core`, `/CurrentPose` | The props of a part |
| `DEFAULT_SEARCH_GROUPS` | `/search` | The groups of the search, for an app that adds groups of its own |
| `defaultGetModel` | `.`, `/3d` | The model download that `Robot` uses by default, for an app that wraps it |
| `deriveSelectedTcpPose` | `.`, `/core`, `/session` | The pose of the selected TCP in a coordinate system, as the pose bar shows it |
| `DetailsEntry` | `/search` | A type that a public member needs |
| `DHLinearAxisProps` | `.`, `/3d` | The props of a part |
| `DHRobotProps` | `.`, `/3d` | The props of a part |
| `DOCUMENTATION_APP` | `/search` | The documentation as a NOVA app, for an app that builds its own app list or links to it |
| `ENTRY_ICONS` | `/search` | The icons that a search index entry can name, for an app that writes its search index |
| `EntrySearchItem` | `/search` | A type that a public member needs |
| `EulerConvention` | `.`, `/core`, `/CurrentPoseBar` | A type that a public member needs |
| `FetchFunction` | `/search` | A type that a public member needs |
| `FetchResponse` | `/search` | A type that a public member needs |
| `fillLink` | `/search` | Fills the placeholders of a link of a search index, for an app that opens it its own way |
| `findSearchResults` | `/search` | The items that a search finds, the best first, for an app with a search UI of its own |
| `FLANGE_NODE_SUFFIX` | `.`, `/3d` | Names the flange in a drawn robot, for an app that reads the drawn chain (RobotPad's 3D debug tools) |
| `GizmoChainOffset` | `.`, `/3d` | A type that a public member needs |
| `GizmoDhParameter` | `.`, `/3d` | A type that a public member needs |
| `GizmoJointLimit` | `.`, `/3d` | A type that a public member needs |
| `groupSearchResults` | `/search` | The results in groups, for an app with a search UI of its own |
| `groupsWithoutQuery` | `/search` | What a search shows while its field is empty, for an app with a search UI of its own |
| `hasCapability` | `/search` | Whether the user has a right, for an app that guards its own pages or actions |
| `hasCapabilityForAnyResource` | `/search` | Whether the user has a right for at least one resource, for an app that guards its own pages |
| `i18n` | `.`, `/core`, `/search` | The library's translations: an app sets their language with it |
| `IconComponent` | `/search` | A type that a public member needs |
| `IncrementalCartesianMotionRequest` | `.`, `/core`, `/session` | A type that a public member needs |
| `IncrementalMotion` | `.`, `/core`, `/session` | A type that a public member needs |
| `installedApp` | `/search` | An app that a user installed in a cell, for an app that adds it to its app list |
| `InstalledApp` | `/search` | A type that a public member needs |
| `installedAppsFromNats` | `/search` | The installed apps of each cell from NATS, as NovaDeck reads them, for `novaApps` |
| `InterpolationOptions` | `.`, `/core`, `/3d` | A type that a public member needs |
| `isAssignedToCell` | `/search` | Whether the user may open a cell, for an app that guards its cell pages |
| `isRobotLoadStepError` | `.`, `/core`, `/session` | Tells a failed step of a robot load from other errors, e.g. to offer `load.retry()` |
| `JogAxis` | `.`, `/core`, `/3d`, `/JoggingButtons`, `/JoggingGizmo`, `/RobotControlPanel` | A type that a public member needs |
| `JogControlsProps` | `.`, `/core`, `/3d`, `/JoggingButtons`, `/JoggingGizmo` | The props of a part |
| `JogDirection` | `.`, `/core`, `/3d`, `/JoggingButtons`, `/JoggingGizmo`, `/JoggingJointSlider`, `/RobotControlPanel` | A type that a public member needs |
| `JoggerConnection` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggerConnectionOptions` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggerMode` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggerOrientation` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggingAxes` | `.`, `/3d`, `/RobotScene` | A part |
| `JoggingAxesProps` | `.`, `/3d`, `/RobotScene` | The props of a part |
| `JoggingButtons` | `.`, `/core`, `/JoggingButtons` | A part |
| `JoggingButtonsProps` | `.`, `/core`, `/JoggingButtons` | The props of a part |
| `JoggingCartesianAxisControl` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `JoggingGizmo` | `.`, `/3d`, `/JoggingGizmo` | A part |
| `JoggingGizmoOrientation` | `.`, `/3d`, `/JoggingGizmo` | A part |
| `JoggingGizmoOrientationProps` | `.`, `/3d`, `/JoggingGizmo` | The props of a part |
| `JoggingGizmoProps` | `.`, `/3d`, `/JoggingGizmo` | The props of a part |
| `JoggingJointSlider` | `.`, `/core`, `/JoggingJointSlider` | A part |
| `JoggingJointSliderProps` | `.`, `/core`, `/JoggingJointSlider` | The props of a part |
| `JoggingJointValueControl` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `JoggingPanel` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `JoggingPanelProps` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `JoggingPanelTabId` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `JoggingRefusedError` | `.`, `/core`, `/session` | An error that a public member throws or rejects with |
| `JoggingRefusedReason` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggingStore` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggingStoreOptions` | `.`, `/core`, `/session` | A type that a public member needs |
| `JoggingStoreStorage` | `.`, `/core`, `/session` | A type that a public member needs |
| `JogHandle` | `.`, `/core`, `/3d`, `/JoggingButtons`, `/JoggingGizmo`, `/RobotControlPanel` | A type that a public member needs |
| `JogMotion` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `JOINT_REST_SUFFIX` | `.`, `/3d` | Names a joint's rest frame in a drawn robot, for an app that reads the drawn chain |
| `jointIndexOf` | `.`, `/3d` | Finds the joint of a node in a drawn robot, for an app that reads the drawn chain |
| `JointLimitGizmo` | `.`, `/3d` | A part |
| `JointLimitGizmoProps` | `.`, `/3d` | The props of a part |
| `jointsToText` | `.`, `/core`, `/session` | Joints as the text that Move to reads |
| `jointValuesEqual` | `.`, `/core`, `/session` | Deprecated: kept for apps that use it, removed in the next major version |
| `LabelledTerm` | `/search` | A type that a public member needs |
| `LanguageCode` | `/search` | A type that a public member needs |
| `LanguageText` | `/search` | A type that a public member needs |
| `LanguageWords` | `/search` | A type that a public member needs |
| `LinearAxis` | `.`, `/3d` | A part |
| `LinearAxisProps` | `.`, `/3d` | The props of a part |
| `LINK_PLACEHOLDERS` | `/search` | A type that a public member needs |
| `LinkPlaceholder` | `/search` | A type that a public member needs |
| `LinkValues` | `/search` | A type that a public member needs |
| `LoadedNovaThings` | `/search` | A type that a public member needs |
| `LoadingCover` | `.`, `/core` | A part |
| `LoadingErrorMessage` | `.`, `/core` | A part |
| `loadNovaThings` | `/search` | Reads the cells, robot controllers, motion groups and TCPs, for the search of an app that has not loaded them |
| `LoadNovaThingsOptions` | `/search` | A type that a public member needs |
| `loadRobotSession` | `.`, `/core`, `/session` | Loads a robot session: the way into `/session` |
| `LoadRobotSessionOptions` | `.`, `/core`, `/session` | A type that a public member needs |
| `LocalSearchItems` | `/search` | A type that a public member needs |
| `manufacturerLabel` | `/search` | The manufacturer of a robot controller as NovaDeck shows it, for an app that lists controllers |
| `matchSearch` | `/search` | How well a search finds an item, for an app that searches its own items |
| `MotionGroupOption` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `MotionGroupVisualizer` | `.`, `/3d` | A part |
| `MotionGroupVisualizerExact` | `.`, `/3d` | A part |
| `MotionGroupVisualizerProps` | `.`, `/3d` | The props of a part |
| `MotionStateReadout` | `.`, `/core`, `/session` | A type that a public member needs |
| `MotionStreamConnection` | `.`, `/core`, `/session` | A type that a public member needs |
| `MotionStreamConnectionOptions` | `.`, `/core`, `/session` | A type that a public member needs |
| `natsControllerStateSource` | `/nats` | The live controller state over NATS, as the `stateSource` of `loadRobotSession` |
| `NatsControllerStateSourceOptions` | `/nats` | A type that a public member needs |
| `natsUrlOf` | `/nats` | The NATS address of an instance, for `natsControllerStateSource` |
| `NavigateFunction` | `/search` | A type that a public member needs |
| `NoMotionGroupModal` | `.`, `/core` | A part |
| `NoMotionGroupModalProps` | `.`, `/core` | The props of a part |
| `NOVA_API_APP` | `/search` | The NOVA API as a NOVA app, for an app that builds its own app list or links to it |
| `NOVA_CELL_APPS` | `/search` | NOVA's own cell apps, for an app that builds its own app list or links to it |
| `NOVA_SYSTEM_APPS` | `/search` | NOVA's own system apps, for an app that builds its own app list or links to it |
| `NovaApp` | `/search` | A type that a public member needs |
| `NovaAppDefinition` | `/search` | A type that a public member needs |
| `novaApps` | `/search` | The apps that the user may open, for the app menu and the search of an app without React |
| `NovaAppsOptions` | `/search` | A type that a public member needs |
| `NovaCell` | `/search` | A type that a public member needs |
| `NovaConnection` | `.`, `/core`, `/session`, `/nats`, `/search` | A type that a public member needs |
| `NovaController` | `/search` | A type that a public member needs |
| `NovaHeader` | `/search` | A part |
| `NovaHeaderProps` | `/search` | The props of a part |
| `NovaMotionGroup` | `/search` | A type that a public member needs |
| `NovaSearch` | `/search` | A type that a public member needs |
| `NovaSearchField` | `/search` | A part |
| `NovaSearchFieldHandle` | `/search` | A type that a public member needs |
| `NovaSearchFieldProps` | `/search` | The props of a part |
| `NovaSearchItem` | `/search` | A type that a public member needs |
| `NovaSearchOptions` | `/search` | A type that a public member needs |
| `NovaSession` | `/search` | A type that a public member needs |
| `NovaTcp` | `/search` | A type that a public member needs |
| `NovaThings` | `/search` | A type that a public member needs |
| `OrientationFormat` | `.`, `/core`, `/CurrentPoseBar` | A type that a public member needs |
| `PageOrActionEntry` | `/search` | A type that a public member needs |
| `parseRotationToQuaternion` | `.`, `/3d` | Turns a NOVA rotation into a three.js quaternion, for an app with a 3D view |
| `PermissionApp` | `/search` | A type that a public member needs |
| `planErrorTranslationKey` | `.`, `/core`, `/session` | The translation key of a planning error, for an app that shows it |
| `PlannedTrajectory` | `.`, `/core`, `/session` | A type that a public member needs |
| `PlanTrajectoryResult` | `.`, `/core`, `/session` | A type that a public member needs |
| `Pose3` | `.`, `/3d` | Pose math on three.js objects, for an app with a 3D view |
| `poseEqual` | `.`, `/core`, `/session` | Deprecated: kept for apps that use it, removed in the next major version |
| `poseToText` | `.`, `/core`, `/session` | A pose as the text that Move to reads and the pose bar copies |
| `PresetEnvironment` | `.`, `/3d` | A part |
| `readRecentSearches` | `/search` | The last searches in this browser, for an app with a search UI of its own |
| `RecentSearchesOptions` | `/search` | A type that a public member needs |
| `RecentSearchesStorage` | `/search` | A type that a public member needs |
| `ReferencedPose` | `.`, `/core`, `/session` | A type that a public member needs |
| `resolveCoordinateSystemInWorld` | `.`, `/core`, `/session` | A coordinate system in world, through the systems it is defined in |
| `Robot` | `.`, `/3d` | A part |
| `ROBOT_LOAD_STEP_IDS` | `.`, `/core`, `/session` | The steps of a robot load, for an app that shows the progress its own way |
| `ROBOT_PAD_APP` | `/search` | RobotPad as a NOVA app, for an app that builds its own app list or links to it |
| `RobotActivation` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotActivationState` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotCanvas` | `.`, `/3d`, `/RobotView` | A part |
| `RobotCanvasProps` | `.`, `/3d`, `/RobotView` | The props of a part |
| `RobotControl` | `.`, `/3d`, `/RobotControl` | A part |
| `RobotControlAngleUnit` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlIncrements` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlJogMode` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlJoint` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlJoints` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlJointTarget` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlMoveState` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlMoveTo` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlOption` | `.`, `/core`, `/3d`, `/CurrentPoseBar`, `/RobotControlPanel`, `/RobotHeader` | A type that a public member needs |
| `RobotControlOptions` | `.`, `/3d`, `/RobotControl` | A type that a public member needs |
| `RobotControlPanel` | `.`, `/3d`, `/RobotControlPanel` | A part |
| `RobotControlPanelProps` | `.`, `/3d`, `/RobotControlPanel` | The props of a part |
| `RobotControlPose` | `.`, `/core`, `/3d`, `/CurrentPoseBar`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlProps` | `.`, `/3d`, `/RobotControl` | The props of a part |
| `RobotControlSelect` | `.`, `/core`, `/3d`, `/CurrentPoseBar`, `/RobotControlPanel`, `/RobotHeader` | A type that a public member needs |
| `RobotControlTab` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlTarget` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotControlVelocity` | `.`, `/3d`, `/RobotControlPanel` | A type that a public member needs |
| `RobotDescription` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotGhost` | `.`, `/3d`, `/RobotScene` | A part |
| `RobotGhostProps` | `.`, `/3d`, `/RobotScene` | The props of a part |
| `RobotGhostRobot` | `.`, `/3d`, `/RobotScene` | A type that a public member needs |
| `RobotHeader` | `.`, `/core`, `/RobotHeader` | A part |
| `RobotHeaderActivation` | `.`, `/core`, `/RobotHeader` | A type that a public member needs |
| `RobotHeaderActivationState` | `.`, `/core`, `/RobotHeader` | A type that a public member needs |
| `RobotHeaderProps` | `.`, `/core`, `/RobotHeader` | The props of a part |
| `RobotLiveState` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotLoadProgress` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotLoadStep` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotLoadStepError` | `.`, `/core`, `/session` | An error that a public member throws or rejects with |
| `RobotLoadStepId` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotLoadStepStatus` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotModeChangeError` | `.`, `/core`, `/session` | An error that a public member throws or rejects with |
| `RobotModelSource` | `.`, `/3d` | A type that a public member needs |
| `RobotMotionGroupProps` | `.`, `/3d` | The props of a part |
| `RobotNotMoveableReason` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotPose` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotProps` | `.`, `/3d` | The props of a part |
| `RobotSafety` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotScene` | `.`, `/3d`, `/RobotScene` | A part |
| `RobotSceneProps` | `.`, `/3d`, `/RobotScene` | The props of a part |
| `RobotSceneView` | `.`, `/3d`, `/RobotScene` | A part |
| `RobotSceneViewProps` | `.`, `/3d`, `/RobotScene` | The props of a part |
| `RobotSession` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotSessionError` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotSessionEvent` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotSessionLoad` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotSessionLoadState` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotSessionOptions` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotTargetPose` | `.`, `/core`, `/session` | A type that a public member needs |
| `RobotTcpLike` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `RobotView` | `.`, `/3d`, `/RobotView` | A part |
| `RobotViewProps` | `.`, `/3d`, `/RobotView` | The props of a part |
| `SafetyBar` | `.`, `/core`, `/RobotHeader`, `/SafetyBar` | A part |
| `SafetyBarOfSessionProps` | `.`, `/core`, `/RobotHeader`, `/SafetyBar` | The props of a part |
| `SafetyBarProps` | `.`, `/core`, `/RobotHeader`, `/SafetyBar` | The props of a part |
| `SafetyZonesRenderer` | `.`, `/3d` | A part |
| `SafetyZonesRendererProps` | `.`, `/3d` | The props of a part |
| `SEARCH_GROUPS` | `/search` | A type that a public member needs |
| `SEARCH_INDEX_FILE` | `/search` | The name of an app's search index file, for an app or tool that serves or reads it |
| `SEARCH_INDEX_VERSION` | `/search` | A type that a public member needs |
| `Searchable` | `/search` | A type that a public member needs |
| `SearchEntryFields` | `/search` | A type that a public member needs |
| `SearchEntryFor` | `/search` | A type that a public member needs |
| `SearchEntryKind` | `/search` | A type that a public member needs |
| `SearchGroup` | `/search` | A type that a public member needs |
| `SearchGroupDefinition` | `/search` | A type that a public member needs |
| `SearchGroupId` | `/search` | A type that a public member needs |
| `SearchIconTone` | `/search` | A type that a public member needs |
| `SearchIndex` | `/search` | The format of `search-index.json`, for an app that writes its own search index |
| `SearchIndexCheck` | `/search` | A type that a public member needs |
| `SearchIndexCheckOptions` | `/search` | A type that a public member needs |
| `SearchIndexEntry` | `/search` | A type that a public member needs |
| `SearchIndexes` | `/search` | A type that a public member needs |
| `SearchIndexLoader` | `/search` | A type that a public member needs |
| `SearchIndexLoaderOptions` | `/search` | A type that a public member needs |
| `SearchIndexProblem` | `/search` | A type that a public member needs |
| `SearchItem` | `/search` | A type that a public member needs |
| `searchItems` | `/search` | The items of the search indexes, for an app with a search of its own |
| `SearchItemsOptions` | `/search` | A type that a public member needs |
| `SearchItemStatus` | `/search` | A type that a public member needs |
| `SearchItemUi` | `/search` | A type that a public member needs |
| `SearchKindEntry` | `/search` | A type that a public member needs |
| `SearchMatch` | `/search` | A type that a public member needs |
| `SearchOrder` | `/search` | A type that a public member needs |
| `SearchResult` | `/search` | A type that a public member needs |
| `SearchStatusColor` | `/search` | A type that a public member needs |
| `SearchTerm` | `/search` | A type that a public member needs |
| `SETTINGS_APP` | `/search` | Settings as a NOVA app, for an app that builds its own app list or links to it |
| `SIGNALS_APP` | `/search` | Signals as a NOVA app, for an app that builds its own app list or links to it |
| `StagedTargetPose` | `.`, `/core`, `/session` | A type that a public member needs |
| `SupportedLinearAxis` | `.`, `/3d` | A part |
| `SupportedLinearAxisExact` | `.`, `/3d` | A part |
| `SupportedLinearAxisProps` | `.`, `/3d` | The props of a part |
| `SupportedRobot` | `.`, `/3d` | A part |
| `SupportedRobotExact` | `.`, `/3d` | A part |
| `SupportedRobotProps` | `.`, `/3d` | The props of a part |
| `tcpMotionEqual` | `.`, `/core`, `/session` | Deprecated: kept for apps that use it, removed in the next major version |
| `TcpReferencedPose` | `.`, `/core`, `/session` | A type that a public member needs |
| `textIn` | `/search` | The text of a search index in a language, for an app that shows the entries itself |
| `TextRange` | `/search` | A type that a public member needs |
| `TrajectoryExecutionStore` | `.`, `/core`, `/session` | A type that a public member needs |
| `TrajectoryRenderer` | `.`, `/3d` | A part |
| `TrajectoryRendererProps` | `.`, `/3d` | The props of a part |
| `TrajectoryState` | `.`, `/core`, `/session` | A type that a public member needs |
| `TrajectoryTarget` | `.`, `/core`, `/session` | A type that a public member needs |
| `transformPoseToCoordinateSystem` | `.`, `/core`, `/session` | A pose in another coordinate system, on plain numbers |
| `unwrapRotationVector` | `.`, `/core`, `/session` | Deprecated: kept for apps that use it, removed in the next major version |
| `useInterpolation` | `.`, `/core` | Smooths a stream of joint values for a 3D view of the app's own |
| `useNovaApps` | `/search` | The apps that the user may open, for the app menu of `NovaHeader` and for `NovaSearchField` |
| `useNovaSearch` | `/search` | The system search without its field, for an app with a search UI of its own |
| `UseNovaSearchOptions` | `/search` | A type that a public member needs |
| `useSearchShortcut` | `/search` | Ctrl+K and / lead to the search, for an app that places `NovaSearchField` itself |
| `useSmoothedMotionState` | `.`, `/core`, `/3d` | Smooths a motion state for the `*Exact` parts, which draw it as given |
| `ValueInterpolator` | `.`, `/core`, `/3d` | A type that a public member needs |
| `Vector3Simple` | `.`, `/core`, `/session` | A type that a public member needs |
| `VelocitySlider` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `VelocitySliderLabel` | `.`, `/core` | Deprecated: kept for apps that use it, removed in the next major version |
| `WebGLUnavailableContext` | `.`, `/3d`, `/JoggingGizmo`, `/RobotView` | A type that a public member needs |
| `wordsOfAllLanguages` | `/search` | The keywords of an entry in every language, for an app with a search of its own |
| `WORKSPACES_APP` | `/search` | Workspaces as a NOVA app, for an app that builds its own app list or links to it |
