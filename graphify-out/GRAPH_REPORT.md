# Graph Report - Vehicle-Marketplace-App  (2026-12-07)

## Corpus Check
- 107 files · ~49,157 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 42 file(s) not represented in the graph (top: .ttf 19, .xml 6, (none) 5)

## Summary
- 516 nodes · 1444 edges · 40 communities (17 shown, 23 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 75 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d8d25caa`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- VendorSetup.jsx
- react
- colors.js
- AppDelegate
- AccountScreens.jsx
- dependencies
- OtpScreen.jsx
- devDependencies
- AppNavigator.jsx
- VehicleScreen.jsx
- Getting Started
- BannerSlider.jsx
- react-native-worklets@^0.8.1
- @types/react@^19.2.0
- MainApplication.kt
- MainActivity.kt
- package.json
- tsconfig.json
- scripts
- metro.config.js
- @babel/core@^7.25.2
- @babel/preset-env@^7.25.3
- {useGetCountriesQuery, useGetStatesQuery, useGetCitiesQuery, useGetAreasQuery, useGetBusinessCitiesQuery}
- @react-native/eslint-config@0.84.1
- Brand.test.jsx
- @types/react-test-renderer@^19.1.0
- ehicleData.jsx
- {useGetVehiclesQuery, useRegisterUserMutation, useSendOtpMutation, useVerifyOtpMutation, useRefreshTokenMutation}
- {useGetUserAddressByIdMutation, useUpdateAddressMutation, useDeleteAddressMutation}

## God Nodes (most connected - your core abstractions)
1. `useThemeStyles()` - 103 edges
2. `react` - 69 edges
3. `react-native` - 66 edges
4. `react-native-vector-icons` - 29 edges
5. `react-test-renderer` - 23 edges
6. `NetworkVehicleImage()` - 23 edges
7. `@react-native-async-storage/async-storage` - 17 edges
8. `useTheme()` - 17 edges
9. `react-native-safe-area-context` - 16 edges
10. `WishlistHeart()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `Redux setup` --references--> `LocationFields()`  [INFERRED]
  src/redux/README.md → src/components/LocationFields.jsx
- `ThemedApp()` --calls--> `useTheme()`  [EXTRACTED]
  App.jsx → src/context/ThemeContext.jsx
- `ThemedApp()` --calls--> `WishlistProvider()`  [EXTRACTED]
  App.jsx → src/context/WishlistContext.jsx
- `Form()` --calls--> `LocationFields()`  [EXTRACTED]
  __tests__/LocationFields.test.jsx → src/components/LocationFields.jsx
- `render()` --calls--> `OtpScreen()`  [EXTRACTED]
  __tests__/Otp.test.jsx → src/screens/authScreen/OtpScreen.jsx

## Import Cycles
- None detected.

## Communities (40 total, 23 thin omitted)

### Community 0 - "VendorSetup.jsx"
Cohesion: 0.08
Nodes (27): @react-native-documents/picker@^12.1.0, @react-native-documents/picker, react-test-renderer, createStyles(), LocationFields(), CARS, OTHER_VEHICLES, TWO_WHEELERS (+19 more)

### Community 1 - "react"
Cohesion: 0.12
Nodes (40): react, react-native, react-native-vector-icons, CategoryTab(), createStyles(), createStyles(), LatestVehiclesStatus(), createStyles() (+32 more)

### Community 2 - "colors.js"
Cohesion: 0.09
Nodes (36): react-native-safe-area-context@^5.7.0, @react-native-async-storage/async-storage, react-native-safe-area-context, CategoryCard(), createStyles(), createStyles(), Header(), MenuItem() (+28 more)

### Community 3 - "AppDelegate"
Cohesion: 0.12
Nodes (6): AppDelegate, ReactNativeDelegate, React, React_RCTAppDelegate, ReactAppDependencyProvider, UIKit

### Community 4 - "AccountScreens.jsx"
Cohesion: 0.12
Nodes (30): {useGetProfileQuery}, {useGetUserAddressesQuery}, AccountLogoutContext, AccountNavigator(), AccountScreen(), Avatar(), Button(), createStyles() (+22 more)

### Community 5 - "dependencies"
Cohesion: 0.09
Nodes (22): dependencies, react@19.2.3, react-native@0.84.1, @react-native-async-storage/async-storage@^2.2.0, react-native-gesture-handler@^2.31.0, react-native-keychain@^10.0.0, @react-native/new-app-screen@0.84.1, react-native-reanimated@^4.3.0 (+14 more)

### Community 6 - "OtpScreen.jsx"
Cohesion: 0.11
Nodes (15): Stack, createStyles(), LoginScreen(), createStyles(), onboardingData, OnboardingScreen(), { width, height }, createStyles() (+7 more)

### Community 7 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, @babel/runtime@^7.25.0, eslint@^8.19.0, jest@^29.6.3, prettier@2.8.8, @react-native-community/cli-platform-ios@20.1.0, @react-native/typescript-config@0.84.1, react-test-renderer@19.2.3 (+10 more)

### Community 8 - "AppNavigator.jsx"
Cohesion: 0.09
Nodes (42): App(), displayName, name, ThemedApp(), react-native-keychain, react-redux, @reduxjs/toolkit, ThemeProvider() (+34 more)

### Community 9 - "VehicleScreen.jsx"
Cohesion: 0.14
Nodes (21): {useGetVehicleDetailsQuery}, Conversation, createStyles(), Draft, Enquiry, isConversation(), isVehicleDetails(), MessageScreen() (+13 more)

### Community 10 - "Getting Started"
Cohesion: 0.18
Nodes (10): Android, Congratulations! :tada:, Getting Started, iOS, Learn More, Now what?, Step 1: Start Metro, Step 2: Build and run your app (+2 more)

### Community 11 - "BannerSlider.jsx"
Cohesion: 0.22
Nodes (8): BannerImage(), BannerSlider(), isWebUrl(), styles, {width}, {useGetBannersQuery}, Redux setup, banner

### Community 16 - "package.json"
Cohesion: 0.17
Nodes (11): @react-native/babel-preset@0.84.1, @react-native-community/cli@20.1.0, @react-native-community/cli-platform-android@20.1.0, engines, node, name, private, version (+3 more)

### Community 17 - "tsconfig.json"
Cohesion: 0.29
Nodes (6): compilerOptions, types, exclude, extends, include, @react-native/typescript-config

### Community 18 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, android, ios, lint, start, test

### Community 19 - "metro.config.js"
Cohesion: 0.40
Nodes (3): config, @react-native/metro-config@0.84.1, @react-native/metro-config

### Community 25 - "Brand.test.jsx"
Cohesion: 0.09
Nodes (39): BrandDropdown(), createStyles(), Chip(), createStyles(), Dropdown(), FOUR_WHEELER_FILTER_DEFAULTS, FourWheelerFilterDrawer(), PriceSlider() (+31 more)

## Knowledge Gaps
- **8 isolated node(s):** `UIKit`, `React`, `React_RCTAppDelegate`, `ReactAppDependencyProvider`, `@react-native/typescript-config` (+3 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 132 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `VendorSetup.jsx`, `colors.js`, `AccountScreens.jsx`, `dependencies`, `OtpScreen.jsx`, `AppNavigator.jsx`, `VehicleScreen.jsx`, `BannerSlider.jsx`, `package.json`, `Brand.test.jsx`?**
  _High betweenness centrality (0.135) - this node is a cross-community bridge._
- **What connects `UIKit`, `React`, `React_RCTAppDelegate` to the rest of the system?**
  _8 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `VendorSetup.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08416389811738649 - nodes in this community are weakly interconnected._
- **Why does `react-native` connect `react` to `VendorSetup.jsx`, `colors.js`, `AccountScreens.jsx`, `dependencies`, `OtpScreen.jsx`, `AppNavigator.jsx`, `VehicleScreen.jsx`, `BannerSlider.jsx`, `package.json`, `Brand.test.jsx`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.12280701754385964 - nodes in this community are weakly interconnected._
- **Why does `useThemeStyles()` connect `AccountScreens.jsx` to `VendorSetup.jsx`, `react`, `colors.js`, `OtpScreen.jsx`, `AppNavigator.jsx`, `VehicleScreen.jsx`, `Brand.test.jsx`?**
  _High betweenness centrality (0.123) - this node is a cross-community bridge._
- **Should `colors.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09254901960784313 - nodes in this community are weakly interconnected._