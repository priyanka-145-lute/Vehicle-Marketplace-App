# Graph Report - Vehicle-Marketplace-App  (2026-12-10)

## Corpus Check
- 107 files · ~50,854 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 42 file(s) not represented in the graph (top: .ttf 19, .xml 6, (none) 5)

## Summary
- 531 nodes · 1477 edges · 44 communities (18 shown, 26 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 76 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f6f24840`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- @babel/core@^7.25.2
- react
- ServicesScreen.jsx
- AppDelegate
- AccountScreens.jsx
- dependencies
- OtpScreen.jsx
- devDependencies
- AppNavigator.jsx
- VehicleScreen.jsx
- Getting Started
- MySalesScreen.jsx
- @react-native/babel-preset@0.84.1
- @react-native-community/cli-platform-ios@20.1.0
- MainApplication.kt
- MainActivity.kt
- package.json
- tsconfig.json
- scripts
- metro.config.js
- BannerSlider.jsx
- @babel/preset-env@^7.25.3
- {useGetCountriesQuery, useGetStatesQuery, useGetCitiesQuery, useGetAreasQuery, useGetBusinessCitiesQuery}
- @react-native/typescript-config@0.84.1
- Brand.test.jsx
- @react-native/eslint-config@0.84.1
- ehicleData.jsx
- {useGetMyGalleryQuery, useDeleteGalleryImageMutation}
- {useGetVehiclesQuery, useRegisterUserMutation, useSendOtpMutation, useVerifyOtpMutation, useRefreshTokenMutation}
- {useSaveBusinessProfileMutation, useGetBusinessProfileQuery}
- {useGetUserAddressByIdMutation, useUpdateAddressMutation, useDeleteAddressMutation}
- {useSaveBusinessDetailsMutation, useSaveGalleryMutation}
- LocationFields.jsx

## God Nodes (most connected - your core abstractions)
1. `useThemeStyles()` - 104 edges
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
- `Form()` --calls--> `LocationFields()`  [EXTRACTED]
  __tests__/LocationFields.test.jsx → src/components/LocationFields.jsx
- `Redux setup` --references--> `LocationFields()`  [INFERRED]
  src/redux/README.md → src/components/LocationFields.jsx
- `ThemedApp()` --calls--> `useTheme()`  [EXTRACTED]
  App.jsx → src/context/ThemeContext.jsx
- `ThemedApp()` --calls--> `WishlistProvider()`  [EXTRACTED]
  App.jsx → src/context/WishlistContext.jsx
- `render()` --calls--> `OtpScreen()`  [EXTRACTED]
  __tests__/Otp.test.jsx → src/screens/authScreen/OtpScreen.jsx

## Import Cycles
- None detected.

## Communities (44 total, 26 thin omitted)

### Community 1 - "react"
Cohesion: 0.13
Nodes (36): react-native, react-native-safe-area-context, react-native-vector-icons, CategoryTab(), createStyles(), createStyles(), LatestVehiclesStatus(), createStyles() (+28 more)

### Community 2 - "ServicesScreen.jsx"
Cohesion: 0.11
Nodes (34): react, CategoryCard(), createStyles(), createStyles(), Header(), MenuItem(), createStyles(), SearchBar() (+26 more)

### Community 3 - "AppDelegate"
Cohesion: 0.12
Nodes (6): AppDelegate, ReactNativeDelegate, React, React_RCTAppDelegate, ReactAppDependencyProvider, UIKit

### Community 4 - "AccountScreens.jsx"
Cohesion: 0.08
Nodes (42): LocationFields(), BASE_URL, {useGetProfileQuery}, {useGetUserAddressesQuery}, AccountNavigator(), AccountScreen(), Avatar(), BUSINESS_PROFILE_FIELDS (+34 more)

### Community 5 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, react@19.2.3, react-native@0.84.1, @react-native-async-storage/async-storage@^2.2.0, react-native-gesture-handler@^2.31.0, @react-native/new-app-screen@0.84.1, react-native-reanimated@^4.3.0, react-native-safe-area-context@^5.7.0 (+13 more)

### Community 6 - "OtpScreen.jsx"
Cohesion: 0.10
Nodes (17): @react-navigation/native-stack@^7.14.10, @react-navigation/native-stack, Stack, createStyles(), LoginScreen(), createStyles(), onboardingData, OnboardingScreen() (+9 more)

### Community 7 - "devDependencies"
Cohesion: 0.12
Nodes (16): devDependencies, @babel/runtime@^7.25.0, eslint@^8.19.0, prettier@2.8.8, @react-native-community/cli@20.1.0, @react-native-community/cli-platform-android@20.1.0, react-test-renderer@19.2.3, @types/jest@^29.5.13 (+8 more)

### Community 8 - "AppNavigator.jsx"
Cohesion: 0.08
Nodes (44): App(), displayName, name, ThemedApp(), react-native-keychain@^10.0.0, @reduxjs/toolkit@^2.13.0, react-native-keychain, react-redux (+36 more)

### Community 9 - "VehicleScreen.jsx"
Cohesion: 0.14
Nodes (21): {useGetVehicleDetailsQuery}, Conversation, createStyles(), Draft, Enquiry, isConversation(), isVehicleDetails(), MessageScreen() (+13 more)

### Community 10 - "Getting Started"
Cohesion: 0.18
Nodes (10): Android, Congratulations! :tada:, Getting Started, iOS, Learn More, Now what?, Step 1: Start Metro, Step 2: Build and run your app (+2 more)

### Community 11 - "MySalesScreen.jsx"
Cohesion: 0.12
Nodes (21): @react-native-documents/picker@^12.1.0, @react-native-async-storage/async-storage, @react-native-documents/picker, react-test-renderer, getWishlistKey(), toggleItem(), useWishlist(), WishlistContext (+13 more)

### Community 16 - "package.json"
Cohesion: 0.17
Nodes (11): jest@^29.6.3, @types/react@^19.2.0, typescript@^5.8.3, engines, node, name, private, version (+3 more)

### Community 17 - "tsconfig.json"
Cohesion: 0.29
Nodes (6): compilerOptions, types, exclude, extends, include, @react-native/typescript-config

### Community 18 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, android, ios, lint, start, test

### Community 19 - "metro.config.js"
Cohesion: 0.40
Nodes (3): config, @react-native/metro-config@0.84.1, @react-native/metro-config

### Community 21 - "BannerSlider.jsx"
Cohesion: 0.22
Nodes (8): BannerImage(), BannerSlider(), isWebUrl(), styles, {width}, {useGetBannersQuery}, Redux setup, banner

### Community 25 - "Brand.test.jsx"
Cohesion: 0.09
Nodes (39): BrandDropdown(), createStyles(), Chip(), createStyles(), Dropdown(), FOUR_WHEELER_FILTER_DEFAULTS, FourWheelerFilterDrawer(), PriceSlider() (+31 more)

### Community 43 - "LocationFields.jsx"
Cohesion: 0.23
Nodes (5): createStyles(), button(), complete, Form(), press()

## Knowledge Gaps
- **11 isolated node(s):** `UIKit`, `React`, `React_RCTAppDelegate`, `ReactAppDependencyProvider`, `@react-native/typescript-config` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 134 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `ServicesScreen.jsx` to `react`, `AccountScreens.jsx`, `dependencies`, `OtpScreen.jsx`, `AppNavigator.jsx`, `VehicleScreen.jsx`, `LocationFields.jsx`, `MySalesScreen.jsx`, `package.json`, `BannerSlider.jsx`, `Brand.test.jsx`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **What connects `UIKit`, `React`, `React_RCTAppDelegate` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.12705882352941175 - nodes in this community are weakly interconnected._
- **Why does `react-native` connect `react` to `ServicesScreen.jsx`, `AccountScreens.jsx`, `dependencies`, `OtpScreen.jsx`, `AppNavigator.jsx`, `VehicleScreen.jsx`, `LocationFields.jsx`, `MySalesScreen.jsx`, `package.json`, `BannerSlider.jsx`, `Brand.test.jsx`?**
  _High betweenness centrality (0.129) - this node is a cross-community bridge._
- **Should `ServicesScreen.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1054421768707483 - nodes in this community are weakly interconnected._
- **Why does `useThemeStyles()` connect `AccountScreens.jsx` to `react`, `ServicesScreen.jsx`, `OtpScreen.jsx`, `AppNavigator.jsx`, `VehicleScreen.jsx`, `LocationFields.jsx`, `MySalesScreen.jsx`, `Brand.test.jsx`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **Should `AppDelegate` be split into smaller, more focused modules?**
  _Cohesion score 0.12105263157894737 - nodes in this community are weakly interconnected._