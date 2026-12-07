import UIKit
import React
import ExponeaSDK
import UserNotifications

@main
class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  // React Native is created and started in SceneDelegate (UIScene lifecycle)
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Push notification handling stays on AppDelegate under UIScene
    UNUserNotificationCenter.current().delegate = self

    return true
  }

  // MARK: - Push Notification Token

  func application(
    _ application: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    Exponea.shared.handlePushNotificationToken(deviceToken: deviceToken)
  }

  // MARK: - Remote Notification

  func application(
    _ application: UIApplication,
    didReceiveRemoteNotification userInfo: [AnyHashable: Any],
    fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
  ) {
    Exponea.shared.handlePushNotificationOpened(userInfo: userInfo)
    completionHandler(.newData)
  }

  // MARK: - UNUserNotificationCenterDelegate

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    Exponea.shared.handlePushNotificationOpened(response: response)
    completionHandler()
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([.banner, .list, .sound])
  }

  // MARK: - Universal Links

  // There is no application(_:continue:restorationHandler:) here on purpose. UIKit doesn't call it
  // under UIScene, but the SDK calls it before the scene delegate for the universal links it opens
  // itself (push notifications, in-app messages, content blocks, App Inbox). On React Native 0.88
  // and later RCTLinkingManager ignores the AppDelegate call in a UIScene app, so the method would
  // either keep the link from JavaScript or track the click twice. Without it the SDK delivers
  // those links to SceneDelegate, which tracks them once and forwards them to React Native.

  // MARK: - Custom URL Schemes (legacy AppDelegate lifecycle, see SceneDelegate for UIScene)

  func application(
    _ application: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return RCTLinkingManager.application(
      application,
      open: url,
      options: options
    )
  }
}
