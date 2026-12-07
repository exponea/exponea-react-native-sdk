import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import ExponeaSDK
import class react_native_exponea_sdk.ExponeaSceneHandler

/// UIScene lifecycle entry point and React Native host (React Native 0.88 template layout).
/// `ExponeaSceneDelegate` tracks universal links (cold launch in `willConnectTo`,
/// warm launch in `continue`) as long as `super` is called.
///
/// The Podfile defines `RN_0_88_OR_LATER` from the installed React Native version. React Native 0.88
/// added `startReactNative(withModuleName:in:connectionOptions:)` and the `RCTLinkingManager.scene`
/// methods; on 0.83 to 0.87 the app starts React Native with launch options rebuilt by
/// `ExponeaSceneHandler` and forwards links through the `RCTLinkingManager.application` methods.
class SceneDelegate: ExponeaSceneDelegate {
  var window: UIWindow?
  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    super.scene(scene, willConnectTo: session, options: connectionOptions)

    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    // SceneDelegate already inherits from ExponeaSceneDelegate, so the React Native
    // factory delegate is a separate object instead of the scene delegate itself.
    let delegate = ReactNativeDelegate()
    delegate.dependencyProvider = RCTAppDependencyProvider()
    let factory = RCTReactNativeFactory(delegate: delegate)
    reactNativeDelegate = delegate
    reactNativeFactory = factory

    let window = UIWindow(windowScene: windowScene)
    self.window = window

#if DEBUG
    factory.devMenuConfiguration = RCTDevMenuConfiguration(
      devMenuEnabled: true,
      shakeGestureEnabled: true,
      keyboardShortcutsEnabled: true
    )
#endif

#if RN_0_88_OR_LATER
    // connectionOptions carry the launch URL / user activity, so Linking.getInitialURL()
    // works on cold launch.
    factory.startReactNative(
      withModuleName: "ExponeaExample",
      in: window,
      connectionOptions: connectionOptions
    )
#else
    // Under UIScene, launchOptions from didFinishLaunchingWithOptions don't contain the launch URL.
    // Rebuild them from connectionOptions so that Linking.getInitialURL() works on cold launch.
    factory.startReactNative(
      withModuleName: "ExponeaExample",
      in: window,
      launchOptions: ExponeaSceneHandler.launchOptions(from: connectionOptions)
    )
#endif
  }

  // MARK: - Universal Links (warm launch)

  override func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    super.scene(scene, continue: userActivity)
#if RN_0_88_OR_LATER
    RCTLinkingManager.scene(scene, continue: userActivity)
#else
    RCTLinkingManager.application(
      UIApplication.shared,
      continue: userActivity,
      restorationHandler: { _ in }
    )
#endif
  }

  // MARK: - Custom URL Schemes (warm launch)

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
#if RN_0_88_OR_LATER
    RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
#else
    for context in URLContexts {
      var options: [UIApplication.OpenURLOptionsKey: Any] = [:]
      if let sourceApplication = context.options.sourceApplication {
        options[.sourceApplication] = sourceApplication
      }
      RCTLinkingManager.application(UIApplication.shared, open: context.url, options: options)
    }
#endif
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
