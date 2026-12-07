const plugin = require('../../app.plugin.js');

describe('Expo config plugin options', () => {
  test('prefers an explicit app group', () => {
    expect(
      plugin._test.resolveAppGroup(
        {
          ios: {
            entitlements: {
              'com.apple.security.application-groups': ['group.inferred'],
            },
          },
        },
        { appGroup: 'group.explicit', enableRichPush: true }
      )
    ).toBe('group.explicit');
  });

  test('infers the app group from entitlements', () => {
    expect(
      plugin._test.resolveAppGroup(
        {
          ios: {
            entitlements: {
              'com.apple.security.application-groups': ['group.inferred'],
            },
          },
        },
        { enableRichPush: true }
      )
    ).toBe('group.inferred');
  });

  test('rejects rich push without an app group', () => {
    expect(() =>
      plugin._test.resolveAppGroup({}, { enableRichPush: true })
    ).toThrow('Rich push requires an appGroup');
  });

  test('does not require an app group when rich push is disabled', () => {
    expect(plugin._test.resolveAppGroup({}, {})).toBeUndefined();
  });

  test('does not store the app group on the config', () => {
    const config = plugin(
      {
        name: 'App',
        ios: { bundleIdentifier: 'com.example.app' },
        // Normally set by the Expo CLI.
        _internal: { projectRoot: require('os').tmpdir() },
      },
      { enableRichPush: true, appGroup: 'group.com.example.app' }
    );
    expect(config).not.toHaveProperty('_exponeaAppGroup');
    expect(JSON.stringify(config)).not.toContain('group.com.example.app');
  });

  test('rejects a content extension without rich push', () => {
    expect(() =>
      plugin(
        {},
        {
          enableNotificationContentExtension: true,
        }
      )
    ).toThrow('enableNotificationContentExtension requires enableRichPush');
  });
});

// AppDelegate.swift from expo-template-bare-minimum@57.
const EXPO_57_APP_DELEGATE = `internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // Linking API
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal Links
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    let result = RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
    return super.application(application, continue: userActivity, restorationHandler: restorationHandler) || result
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func bundleURL() -> URL? {
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
  }
}
`;

// AppDelegate.swift from expo-template-bare-minimum@58. React Native starts in
// the generated SceneDelegate (ExpoAppSceneDelegate), and the Linking and
// universal link overrides are gone.
const EXPO_58_APP_DELEGATE = `internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    // The window is created and React Native is started by \`SceneDelegate\` under the
    // scene-based life cycle (required by the iOS 27 SDK).
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func bundleURL() -> URL? {
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
  }
}
`;

const REGISTER_TOKEN_SUPER =
  'super.application(application, didRegisterForRemoteNotificationsWithDeviceToken: deviceToken)';
const RECEIVE_PUSH_SUPER =
  'super.application(application, didReceiveRemoteNotification: userInfo, fetchCompletionHandler: completionHandler)';

function count(contents: string, expected: string): number {
  return contents.split(expected).length - 1;
}

// Source of an expression that matches the generated tracking of a universal
// link activity, which skips an activity it has already tracked.
function trackedOnce(activity: string): string {
  return String.raw`if exponeaTrackedUniversalLink !== ${activity} \{\s*exponeaTrackedUniversalLink = ${activity}\s*Exponea\.shared\.handleUniversalLink\(${activity}\)\s*\}`;
}

// Body of the AppDelegate override that contains the given text.
function appDelegateMethod(contents: string, name: string): string {
  const start = contents.lastIndexOf(
    'func application(',
    contents.indexOf(name)
  );
  return contents.slice(start, contents.indexOf('\n  }', start));
}

// The template without the AppDelegate override that contains the given text.
function removeAppDelegateMethod(contents: string, name: string): string {
  const start = contents.lastIndexOf(
    '\n  public override func application(',
    contents.indexOf(name)
  );
  const end = contents.indexOf('\n  }\n', start) + '\n  }\n'.length;
  return contents.slice(0, start) + contents.slice(end);
}

describe('Expo config plugin Android MessageService', () => {
  test('extends FirebaseMessagingService without expo-notifications', () => {
    const source = plugin._test.getMessageServiceSource('com.example', false);
    expect(source).toContain('package com.example;');
    expect(source).toContain(
      'public class MessageService extends FirebaseMessagingService {'
    );
    expect(source).not.toContain('expo.modules.notifications');
    expect(source).toContain('ExponeaModule.Companion.handleRemoteMessage(');
    expect(source).toContain('ExponeaModule.Companion.handleNewToken(');
  });

  test('extends ExpoFirebaseMessagingService with expo-notifications', () => {
    const source = plugin._test.getMessageServiceSource('com.example', true);
    expect(source).toContain(
      'import expo.modules.notifications.service.ExpoFirebaseMessagingService;'
    );
    expect(source).toContain(
      'public class MessageService extends ExpoFirebaseMessagingService {'
    );

    const onMessage = source.slice(
      source.indexOf('onMessageReceived'),
      source.indexOf('onNewToken')
    );
    // Only non-Exponea messages go to expo-notifications.
    expect(onMessage).toMatch(
      /if \(!Exponea\.INSTANCE\.isExponeaPushNotification\(remoteMessage\.getData\(\)\)\) \{\s*super\.onMessageReceived\(remoteMessage\);\s*return;\s*\}\s*ExponeaModule\.Companion\.handleRemoteMessage\(/
    );

    const onNewToken = source.slice(source.indexOf('onNewToken'));
    expect(onNewToken).toContain('super.onNewToken(token);');
    expect(onNewToken).toContain('ExponeaModule.Companion.handleNewToken(');
  });
});

describe('Expo config plugin Swift AppDelegate', () => {
  const { modifySwiftAppDelegate } = plugin._test;

  test('owns the notification center delegate without expo-notifications', () => {
    const result = modifySwiftAppDelegate(EXPO_57_APP_DELEGATE, {
      expoNotifications: false,
    });
    expect(result).toContain(
      'class AppDelegate: ExpoAppDelegate, UNUserNotificationCenterDelegate {'
    );
    expect(
      count(result, 'UNUserNotificationCenter.current().delegate = self')
    ).toBe(1);
    expect(
      count(
        result,
        'Exponea.shared.handlePushNotificationOpened(response: response)'
      )
    ).toBe(1);
    expect(result).toContain('completionHandler([.banner, .list, .sound])');
    expect(result).not.toContain('ExpoNotifications');
    expect(result).not.toContain('NotificationCenterManager');
  });

  test('registers with expo-notifications instead of taking the delegate', () => {
    const result = modifySwiftAppDelegate(EXPO_57_APP_DELEGATE, {
      expoNotifications: true,
    });
    expect(result).toContain('internal import ExpoNotifications');
    expect(result).toContain('class AppDelegate: ExpoAppDelegate {');
    expect(result).not.toContain('UNUserNotificationCenterDelegate');
    expect(result).not.toContain('UNUserNotificationCenter.current().delegate');
    expect(result).not.toContain('willPresent');
    expect(
      count(
        result,
        'NotificationCenterManager.shared.addDelegate(ExponeaNotificationDelegate.shared)'
      )
    ).toBe(1);
    // The singleton keeps the delegate alive however the manager stores it.
    expect(result).toMatch(
      /final class ExponeaNotificationDelegate: NotificationDelegate \{\s*static let shared = ExponeaNotificationDelegate\(\)\s*func didReceive\(_ response: UNNotificationResponse, completionHandler: @escaping \(\) -> Void\) -> Bool \{\s*Exponea\.shared\.handlePushNotificationOpened\(response: response\)[\s\S]*?return false/
    );
  });

  test.each([false, true])(
    'calls Exponea and then super for remote notifications (expo-notifications: %s)',
    (expoNotifications) => {
      const result = modifySwiftAppDelegate(EXPO_57_APP_DELEGATE, {
        expoNotifications,
      });
      const registerToken = appDelegateMethod(
        result,
        'didRegisterForRemoteNotificationsWithDeviceToken'
      );
      expect(registerToken).toMatch(
        /\{\s*Exponea\.shared\.handlePushNotificationToken\(deviceToken: deviceToken\)\s*super\.application\(application, didRegisterForRemoteNotificationsWithDeviceToken: deviceToken\)\s*$/
      );

      const receivePush = appDelegateMethod(
        result,
        'didReceiveRemoteNotification'
      );
      expect(receivePush).toMatch(
        /\{\s*Exponea\.shared\.handlePushNotificationOpened\(userInfo: userInfo\)\s*super\.application\(application, didReceiveRemoteNotification: userInfo, fetchCompletionHandler: completionHandler\)\s*$/
      );
      expect(result).not.toContain('completionHandler(.newData)');
      expect(result).toContain(
        'Exponea.shared.handleUniversalLink(userActivity)'
      );
      expect(result).not.toContain('trackCampaignClick');
    }
  );

  test('tracks universal links with the activity parameter of the override', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      'continue userActivity: NSUserActivity',
      'continue activity: NSUserActivity'
    ).replace(/continue: userActivity/g, 'continue: activity');
    const result = modifySwiftAppDelegate(template, {});
    expect(result).toMatch(
      new RegExp(
        String.raw`restorationHandler: @escaping \(\[UIUserActivityRestoring\]\?\) -> Void\s*\) -> Bool \{\s*${trackedOnce('activity')}\s*let result = RCTLinkingManager`
      )
    );
  });

  test('tracks universal links in an override that spells the handler with any', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      '([UIUserActivityRestoring]?) -> Void',
      '([any UIUserActivityRestoring]?) -> Void'
    );
    expect(template).not.toBe(EXPO_57_APP_DELEGATE);
    const result = modifySwiftAppDelegate(template, {});
    expect(count(result, 'continue userActivity: NSUserActivity')).toBe(1);
    expect(result).toMatch(
      new RegExp(
        String.raw`restorationHandler: @escaping \(\[any UIUserActivityRestoring\]\?\) -> Void\s*\) -> Bool \{\s*${trackedOnce('userActivity')}\s*let result = RCTLinkingManager`
      )
    );
  });

  // An Expo SDK 58 app that brings its own override, written the way Xcode
  // autocompletes it. The plugin must patch it instead of adding a second one.
  test('patches an own universal link override that spells the handler with any', () => {
    const template = EXPO_58_APP_DELEGATE.replace(
      '\n}\n\nclass ReactNativeDelegate',
      `

  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([any UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    return super.application(application, continue: userActivity, restorationHandler: restorationHandler)
  }
}

class ReactNativeDelegate`
    );
    expect(template).not.toBe(EXPO_58_APP_DELEGATE);
    const result = modifySwiftAppDelegate(template, {});
    expect(count(result, 'continue userActivity: NSUserActivity')).toBe(1);
    expect(result).toMatch(
      new RegExp(
        String.raw`\(\[any UIUserActivityRestoring\]\?\) -> Void\s*\) -> Bool \{\s*${trackedOnce('userActivity')}\s*return super\.application`
      )
    );
    expect(
      count(
        result,
        'private weak var exponeaTrackedUniversalLink: NSUserActivity?'
      )
    ).toBe(1);
  });

  test('leaves a universal link override it cannot read and warns', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const template = EXPO_57_APP_DELEGATE.replace(
        'restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void',
        'restorationHandler: @escaping RestorationHandler'
      );
      expect(template).not.toBe(EXPO_57_APP_DELEGATE);
      const result = modifySwiftAppDelegate(template, {});
      expect(count(result, 'continue userActivity: NSUserActivity')).toBe(1);
      expect(result).not.toContain('Exponea.shared.handleUniversalLink(');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('Exponea.shared.handleUniversalLink(_:)')
      );
      // On Expo SDK 58 a link that the SDK opens itself reaches the method
      // twice, so the warning has to give the lines the plugin generates, with
      // their guard, and not a bare handleUniversalLink call.
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(trackedOnce('userActivity')))
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'private weak var exponeaTrackedUniversalLink: NSUserActivity?'
        )
      );
      // The rest of the AppDelegate is still patched.
      expect(result).toContain('Exponea.shared.handlePushNotificationToken(');
    } finally {
      warn.mockRestore();
    }
  });

  test('does not warn when it patches or adds the universal link override', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      modifySwiftAppDelegate(EXPO_57_APP_DELEGATE, {});
      modifySwiftAppDelegate(EXPO_58_APP_DELEGATE, {});
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  test('adds the universal link override when the template has none', () => {
    const template = removeAppDelegateMethod(
      EXPO_57_APP_DELEGATE,
      'continue userActivity'
    );
    const result = modifySwiftAppDelegate(template, {});
    expect(count(result, 'continue userActivity: NSUserActivity')).toBe(1);
    expect(result).toMatch(
      new RegExp(
        String.raw`restorationHandler: @escaping \(\[UIUserActivityRestoring\]\?\) -> Void\s*\) -> Bool \{\s*${trackedOnce('userActivity')}\s*let result = RCTLinkingManager\.application\(application, continue: userActivity, restorationHandler: restorationHandler\)\s*return super\.application\(application, continue: userActivity, restorationHandler: restorationHandler\) \|\| result\s*\}`
      )
    );
  });

  describe('Expo SDK 58 template', () => {
    // ExpoAppSceneDelegate forwards cold-launch (willConnectTo) and warm-launch
    // (scene continue) user activities to the app delegate's override, so the
    // plugin has to provide it.
    test('adds a tracked universal link override with the SDK 57 body', () => {
      const result = modifySwiftAppDelegate(EXPO_58_APP_DELEGATE, {});
      const override = appDelegateMethod(
        result,
        'continue userActivity: NSUserActivity'
      );
      expect(result).toContain(
        'public override func application(\n    _ application: UIApplication,\n    continue userActivity: NSUserActivity,'
      );
      expect(override).toMatch(
        new RegExp(
          String.raw`\{\s*${trackedOnce('userActivity')}\s*let result = RCTLinkingManager`
        )
      );
      expect(override).toContain(
        'return super.application(application, continue: userActivity, restorationHandler: restorationHandler) || result'
      );
      expect(count(result, 'Exponea.shared.handleUniversalLink(')).toBe(1);
    });

    // The native SDK passes a link it opens itself to the override and, when
    // the override returns false, to the scene delegate. ExpoAppSceneDelegate
    // forwards that activity to the override again.
    test('tracks an activity that reaches the override twice only once', () => {
      const result = modifySwiftAppDelegate(EXPO_58_APP_DELEGATE, {});
      const override = appDelegateMethod(
        result,
        'continue userActivity: NSUserActivity'
      );
      const tracking = override.indexOf(
        'Exponea.shared.handleUniversalLink(userActivity)'
      );
      const guard = override.indexOf(
        'if exponeaTrackedUniversalLink !== userActivity {'
      );
      expect(guard).toBeGreaterThan(-1);
      expect(guard).toBeLessThan(tracking);
      expect(tracking).toBeLessThan(override.indexOf('let result ='));
      // Held weakly, so a later activity is never compared with a released one.
      expect(
        count(
          result,
          '\n  private weak var exponeaTrackedUniversalLink: NSUserActivity?\n'
        )
      ).toBe(1);
    });

    test('patches push handling on the scene-based template', () => {
      const result = modifySwiftAppDelegate(EXPO_58_APP_DELEGATE, {});
      expect(result).toContain(
        'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider, UNUserNotificationCenterDelegate {'
      );
      expect(result).toMatch(
        /didFinishLaunchingWithOptions launchOptions: \[UIApplication\.LaunchOptionsKey: Any\]\? = nil\s*\) -> Bool \{\s*UNUserNotificationCenter\.current\(\)\.delegate = self/
      );
      expect(count(result, REGISTER_TOKEN_SUPER)).toBe(1);
      expect(count(result, RECEIVE_PUSH_SUPER)).toBe(1);
      expect(
        count(
          result,
          'Exponea.shared.handlePushNotificationToken(deviceToken: deviceToken)'
        )
      ).toBe(1);
      // The template already imports React, which provides RCTLinkingManager.
      expect(count(result, 'import React\n')).toBe(1);
    });

    test('is idempotent', () => {
      const once = modifySwiftAppDelegate(EXPO_58_APP_DELEGATE, {});
      expect(modifySwiftAppDelegate(once, {})).toBe(once);
    });

    test('adds the React import when a customised AppDelegate lacks it', () => {
      const template = EXPO_58_APP_DELEGATE.replace('import React\n', '');
      const result = modifySwiftAppDelegate(template, {});
      expect(count(result, 'import React\n')).toBe(1);
    });
  });

  test('installs the notification delegate at the start of didFinishLaunching', () => {
    // A customised launch method that does not end with `return super...`.
    const template = EXPO_57_APP_DELEGATE.replace(
      'return super.application(application, didFinishLaunchingWithOptions: launchOptions)',
      'let launched = super.application(application, didFinishLaunchingWithOptions: launchOptions)\n    return launched'
    );
    const result = modifySwiftAppDelegate(template, {
      expoNotifications: false,
    });
    expect(appDelegateMethod(result, 'didFinishLaunchingWithOptions')).toMatch(
      /-> Bool \{\s*UNUserNotificationCenter\.current\(\)\.delegate = self\s*let delegate = ReactNativeDelegate\(\)/
    );
    expect(
      count(result, 'UNUserNotificationCenter.current().delegate = self')
    ).toBe(1);
  });

  test('fails when didFinishLaunching is missing instead of skipping the delegate', () => {
    const template = removeAppDelegateMethod(
      EXPO_57_APP_DELEGATE,
      'didFinishLaunchingWithOptions'
    );
    expect(() =>
      modifySwiftAppDelegate(template, { expoNotifications: false })
    ).toThrow('Cannot find `application(_:didFinishLaunchingWithOptions:)`');
  });

  test.each([
    [false, true],
    [true, false],
  ])(
    'rejects an AppDelegate generated with expo-notifications: %s once the app has it: %s',
    (generated, now) => {
      const once = modifySwiftAppDelegate(EXPO_57_APP_DELEGATE, {
        expoNotifications: generated,
      });
      expect(() =>
        modifySwiftAppDelegate(once, { expoNotifications: now })
      ).toThrow('npx expo prebuild --clean');
    }
  );

  test('patches remote notification methods already in the template', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      '\n}\n\nclass ReactNativeDelegate',
      `
  public override func application(
    _ app: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken token: Data
  ) {
    print("token")
    super.application(app, didRegisterForRemoteNotificationsWithDeviceToken: token)
  }

  public override func application(
    _ app: UIApplication,
    didReceiveRemoteNotification payload: [AnyHashable: Any],
    fetchCompletionHandler handler: @escaping (UIBackgroundFetchResult) -> Void
  ) {
    if payload.isEmpty {
      print("empty")
    }
  }
}

class ReactNativeDelegate`
    );
    const result = modifySwiftAppDelegate(template, {
      expoNotifications: true,
    });
    expect(
      count(result, 'didRegisterForRemoteNotificationsWithDeviceToken')
    ).toBe(2);
    expect(count(result, 'didReceiveRemoteNotification')).toBe(2);

    const registerToken = appDelegateMethod(
      result,
      'didRegisterForRemoteNotificationsWithDeviceToken token'
    );
    expect(registerToken).toMatch(
      /\{\s*Exponea\.shared\.handlePushNotificationToken\(deviceToken: token\)\s*print\("token"\)\s*super\.application\(app, didRegisterForRemoteNotificationsWithDeviceToken: token\)\s*$/
    );
    expect(
      count(
        result,
        'super.application(app, didRegisterForRemoteNotificationsWithDeviceToken'
      )
    ).toBe(1);

    const receivePush = appDelegateMethod(
      result,
      'didReceiveRemoteNotification payload'
    );
    expect(receivePush).toMatch(
      /\{\s*Exponea\.shared\.handlePushNotificationOpened\(userInfo: payload\)\s*if payload\.isEmpty \{\s*print\("empty"\)\s*\}\s*super\.application\(app, didReceiveRemoteNotification: payload, fetchCompletionHandler: handler\)\s*$/
    );
  });

  test('keeps a template completion handler call instead of adding super', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      '\n}\n\nclass ReactNativeDelegate',
      `
  public override func application(
    _ application: UIApplication,
    didReceiveRemoteNotification userInfo: [AnyHashable: Any],
    fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
  ) {
    completionHandler(.noData)
  }
}

class ReactNativeDelegate`
    );
    const result = modifySwiftAppDelegate(template, {});
    expect(result).not.toContain(RECEIVE_PUSH_SUPER);
    expect(count(result, 'completionHandler(.noData)')).toBe(1);
  });

  test('rejects an Objective-C AppDelegate', () => {
    expect(() => plugin._test.assertSwiftAppDelegate('objc')).toThrow(
      'Only a Swift AppDelegate is supported'
    );
    expect(() => plugin._test.assertSwiftAppDelegate('swift')).not.toThrow();
  });

  test.each([
    [
      'public class AppDelegate: ExpoAppDelegate {',
      'public class AppDelegate: ExpoAppDelegate, UNUserNotificationCenterDelegate {',
    ],
    [
      'final class AppDelegate : ExpoAppDelegate, CustomProtocol {',
      'final class AppDelegate : ExpoAppDelegate, CustomProtocol, UNUserNotificationCenterDelegate {',
    ],
  ])('adds delegate conformance to "%s"', (declaration, expected) => {
    const template = EXPO_57_APP_DELEGATE.replace(
      'class AppDelegate: ExpoAppDelegate {',
      declaration
    );
    const result = modifySwiftAppDelegate(template, {
      expoNotifications: false,
    });
    expect(result).toContain(expected);
    expect(count(result, 'UNUserNotificationCenterDelegate')).toBe(1);
  });

  test('keeps existing delegate conformance', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      'class AppDelegate: ExpoAppDelegate {',
      'class AppDelegate: ExpoAppDelegate, UNUserNotificationCenterDelegate {'
    );
    const result = modifySwiftAppDelegate(template, {
      expoNotifications: false,
    });
    expect(count(result, 'UNUserNotificationCenterDelegate')).toBe(1);
  });

  test('fails when the AppDelegate class declaration is missing', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      'class AppDelegate: ExpoAppDelegate {',
      'class MyDelegate: ExpoAppDelegate {'
    );
    expect(() =>
      modifySwiftAppDelegate(template, { expoNotifications: false })
    ).toThrow('Cannot find `class AppDelegate: ...`');
  });

  test('patches an existing didReceive handler with nested braces', () => {
    const template = EXPO_57_APP_DELEGATE.replace(
      '\n}\n\nclass ReactNativeDelegate',
      `
  public func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive tapped: UNNotificationResponse,
    withCompletionHandler done: @escaping () -> Void
  ) {
    if tapped.actionIdentifier == "x" {
      print("x")
    }
    done()
  }
}

class ReactNativeDelegate`
    );
    const result = modifySwiftAppDelegate(template, {
      expoNotifications: false,
    });
    expect(count(result, 'didReceive tapped: UNNotificationResponse')).toBe(1);
    expect(result).toMatch(
      /withCompletionHandler done: @escaping \(\) -> Void\s*\) \{\s*Exponea\.shared\.handlePushNotificationOpened\(response: tapped\)\s*if tapped\.actionIdentifier == "x" \{\s*print\("x"\)\s*\}\s*done\(\)\s*\}/
    );
    expect(result).not.toContain('didReceive response: UNNotificationResponse');
  });

  test.each([false, true])(
    'is idempotent (expo-notifications: %s)',
    (expoNotifications) => {
      const once = modifySwiftAppDelegate(EXPO_57_APP_DELEGATE, {
        expoNotifications,
      });
      expect(modifySwiftAppDelegate(once, { expoNotifications })).toBe(once);
      expect(count(once, REGISTER_TOKEN_SUPER)).toBe(1);
      expect(count(once, RECEIVE_PUSH_SUPER)).toBe(1);
    }
  );
});

describe('Expo config plugin expo-notifications detection', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');

  function projectRoot(installed: boolean, declared = installed): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'exponea-expo-'));
    roots.push(root);
    fs.writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'app',
        dependencies: declared ? { 'expo-notifications': '~57.0.0' } : {},
      })
    );
    if (installed) {
      const packageDir = path.join(root, 'node_modules', 'expo-notifications');
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, 'package.json'),
        '{"name":"expo-notifications","version":"57.0.0"}'
      );
    }
    return root;
  }
  const roots: string[] = [];

  afterAll(() => {
    for (const root of roots) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('resolves expo-notifications from the app project', () => {
    expect(plugin._test.hasExpoNotifications(projectRoot(true))).toBe(true);
  });

  test('does not find expo-notifications in a project without it', () => {
    expect(plugin._test.hasExpoNotifications(projectRoot(false))).toBe(false);
  });

  test('ignores an installed copy the app does not depend on', () => {
    // For example hoisted from another workspace in a monorepo.
    expect(plugin._test.hasExpoNotifications(projectRoot(true, false))).toBe(
      false
    );
  });

  test('ignores a declared dependency that is not installed', () => {
    expect(plugin._test.hasExpoNotifications(projectRoot(false, true))).toBe(
      false
    );
  });
});

describe('Expo config plugin Xcode targets', () => {
  // The xcode library stores target names quoted.
  function xcodeProject(embedded: boolean) {
    const objects = {
      PBXBuildFile: embedded
        ? { BUILDFILE: { fileRef: 'PRODUCT' }, BUILDFILE_comment: 'x' }
        : {},
      PBXCopyFilesBuildPhase: {
        COPY: { dstSubfolderSpec: 13, files: [{ value: 'BUILDFILE' }] },
      },
    };
    const targets = {
      APP: {
        name: '"App"',
        productType: '"com.apple.product-type.application"',
        buildPhases: [{ value: 'COPY' }],
      },
      APP_comment: 'App',
      NSE: {
        name: '"ExponeaNotificationService"',
        productType: '"com.apple.product-type.app-extension"',
        productReference: 'PRODUCT',
      },
      NSE_comment: 'ExponeaNotificationService',
    };
    return {
      hash: { project: { objects } },
      pbxNativeTargetSection: () => targets,
      addBuildPhase: jest.fn(),
    };
  }

  test('finds targets whose names are quoted', () => {
    expect(
      plugin._test.findNativeTargetByName(
        xcodeProject(true),
        'ExponeaNotificationService'
      )
    ).toEqual(expect.objectContaining({ uuid: 'NSE' }));
  });

  test('does not embed an extension twice', () => {
    const project = xcodeProject(true);
    expect(
      plugin._test.ensureNseEmbeddedInAppTarget(
        project,
        'ExponeaNotificationService',
        'App'
      )
    ).toBe(false);
    expect(project.addBuildPhase).not.toHaveBeenCalled();
  });

  test('embeds a missing extension in the app target', () => {
    const project = xcodeProject(false);
    expect(
      plugin._test.ensureNseEmbeddedInAppTarget(
        project,
        'ExponeaNotificationService',
        'App'
      )
    ).toBe(true);
    expect(project.addBuildPhase).toHaveBeenCalledWith(
      ['ExponeaNotificationService.appex'],
      'PBXCopyFilesBuildPhase',
      'Embed App Extensions',
      'APP',
      { dstSubfolderSpec: 13, dstPath: '' }
    );
  });
});

describe('Expo config plugin build.gradle', () => {
  const GRADLE = `android {
    defaultConfig {
        applicationId "com.example"
    }
}

dependencies {
    implementation("com.facebook.react:react-android")
}
`;

  test('adds Firebase Messaging and multidex', () => {
    const result = plugin._test.patchAppBuildGradle(GRADLE, null);
    expect(result).toMatch(/defaultConfig \{\n\s+multiDexEnabled true/);
    expect(result).toMatch(
      /dependencies \{\n\s+implementation\("com\.google\.firebase:firebase-messaging:24\.0\.0"\)/
    );
    expect(plugin._test.patchAppBuildGradle(result, null)).toBe(result);
  });

  test('adds the native SDK when expo-notifications needs it', () => {
    const result = plugin._test.patchAppBuildGradle(
      GRADLE,
      'com.exponea.sdk:sdk:5.5.0'
    );
    expect(result).toContain('implementation("com.exponea.sdk:sdk:5.5.0")');
  });

  test.each([
    [
      'without defaultConfig',
      GRADLE.replace('defaultConfig {', 'productFlavors {'),
    ],
    [
      'without dependencies',
      GRADLE.replace('dependencies {', 'configurations {'),
    ],
  ])('fails %s instead of corrupting the file', (_name, gradle) => {
    expect(() => plugin._test.patchAppBuildGradle(gradle, null)).toThrow(
      'Cannot find the \`defaultConfig {\` and \`dependencies {\` blocks'
    );
  });
});

describe('Expo config plugin generated files', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  let dir: string;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exponea-expo-files-'));
  });

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('rewrites a plugin-owned file only when its content changes', () => {
    const file = path.join(dir, 'MessageService.java');
    const standalone = plugin._test.getMessageServiceSource(
      'com.example',
      false
    );
    const withExpoNotifications = plugin._test.getMessageServiceSource(
      'com.example',
      true
    );
    expect(plugin._test.writeFileIfChanged(file, standalone)).toBe(true);
    expect(plugin._test.writeFileIfChanged(file, standalone)).toBe(false);
    // Adding expo-notifications without `prebuild --clean` regenerates the service.
    expect(plugin._test.writeFileIfChanged(file, withExpoNotifications)).toBe(
      true
    );
    expect(fs.readFileSync(file, 'utf-8')).toBe(withExpoNotifications);
  });

  test('fills extension templates and rejects unknown placeholders', () => {
    expect(
      plugin._test.fillTemplate(
        '<string>{{APP_VERSION}}</string> {{APP_GROUP_ID}}',
        { APP_VERSION: '1.2.3', APP_GROUP_ID: 'group.app' }
      )
    ).toBe('<string>1.2.3</string> group.app');
    expect(() => plugin._test.fillTemplate('{{APP_GROUP_ID}}', {})).toThrow(
      'No value for {{APP_GROUP_ID}}'
    );
  });

  test('extension templates take the bundle identifier from the build settings', () => {
    for (const target of [
      'ExponeaNotificationService',
      'ExponeaNotificationContent',
    ]) {
      const plist = fs.readFileSync(
        path.resolve(
          __dirname,
          '..',
          '..',
          'plugin',
          'ios',
          target,
          `${target}-Info.plist`
        ),
        'utf-8'
      );
      expect(plist).toContain(
        '<key>CFBundleIdentifier</key>\n\t<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>'
      );
      expect(plist).not.toContain('{{APP_BUNDLE_ID}}');
    }
  });
});

describe('Expo config plugin native pins', () => {
  const fs = require('fs');
  const path = require('path');
  const root = path.resolve(__dirname, '..', '..');

  test('reads the Android SDK pin from android/build.gradle', () => {
    expect(plugin._test.getNativeAndroidSdkDependency()).toMatch(
      /^com\.exponea\.sdk:sdk:\d+\.\d+\.\d+$/
    );
  });

  const gitSource = 'https://github.com/exponea/exponea-ios-sdk.git';

  test('takes the native pods from the SDK repository at the podspec version', () => {
    const version = plugin._test.getNativeIosSdkVersion();
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    const appPod = plugin._test.nativeIosSdkPodLine('ExponeaSDK', version);
    const extensionPod = plugin._test.nativeIosSdkPodLine(
      'ExponeaSDK-Notifications',
      version
    );
    expect(appPod).toBe(
      `pod 'ExponeaSDK', :git => '${gitSource}', :tag => '${version}'`
    );
    // The bare example (app target, both extensions) and the setup docs use the
    // same source and version, so a native bump has to update them together.
    const podfile = fs.readFileSync(
      path.join(root, 'example', 'ios', 'Podfile'),
      'utf-8'
    );
    expect(podfile.split(appPod).length - 1).toBe(1);
    expect(podfile.split(extensionPod).length - 1).toBe(2);
    for (const doc of ['setup.md', 'push-ios.md', 'version-update.md']) {
      const contents = fs.readFileSync(
        path.join(root, 'documentation', doc),
        'utf-8'
      );
      expect(contents).toContain(`:tag => '${version}'`);
    }
  });

  test('adds the extension pod target once', () => {
    const podfile = "target 'App' do\nend\n";
    const result = plugin._test.addExtensionPodTarget(
      podfile,
      'ExponeaNotificationService',
      '5.0.0'
    );
    expect(result).toBe(
      `target 'App' do\nend\n\ntarget 'ExponeaNotificationService' do\n  pod 'ExponeaSDK-Notifications', :git => '${gitSource}', :tag => '5.0.0'\nend\n`
    );
    expect(
      plugin._test.addExtensionPodTarget(
        result,
        'ExponeaNotificationService',
        '5.0.0'
      )
    ).toBe(result);
  });

  test('adds the ExponeaSDK pod to the app target once', () => {
    const podfile =
      "target 'App' do\n  use_expo_modules!\nend\n\ntarget 'ExponeaNotificationService' do\nend\n";
    const result = plugin._test.addAppTargetNativeSdkPod(
      podfile,
      'App',
      '5.0.0'
    );
    expect(result).toBe(
      `target 'App' do\n  pod 'ExponeaSDK', :git => '${gitSource}', :tag => '5.0.0'\n  use_expo_modules!\nend\n\ntarget 'ExponeaNotificationService' do\nend\n`
    );
    expect(plugin._test.addAppTargetNativeSdkPod(result, 'App', '5.0.0')).toBe(
      result
    );
  });

  test('falls back to the first target and leaves a declared pod alone', () => {
    expect(
      plugin._test.addAppTargetNativeSdkPod(
        "target 'Renamed' do\nend\n",
        'App',
        '5.0.0'
      )
    ).toBe(
      `target 'Renamed' do\n  pod 'ExponeaSDK', :git => '${gitSource}', :tag => '5.0.0'\nend\n`
    );
    const declared =
      "target 'App' do\n  pod 'ExponeaSDK', :path => '../sdk'\nend\n";
    expect(
      plugin._test.addAppTargetNativeSdkPod(declared, 'App', '5.0.0')
    ).toBe(declared);
    expect(
      plugin._test.addAppTargetNativeSdkPod('# no targets\n', 'App', '5.0.0')
    ).toBe('# no targets\n');
  });

  test('moves its own native pod lines to the pinned version', () => {
    const prebuilt = [
      "target 'App' do",
      `  pod 'ExponeaSDK', :git => '${gitSource}', :tag => '5.1.0'`,
      'end',
      "target 'ExponeaNotificationService' do",
      `  pod "ExponeaSDK-Notifications", :git => "${gitSource}", :tag => "5.1.0"`,
      'end',
      "target 'ExponeaNotificationContent' do",
      "  pod 'ExponeaSDK-Notifications', '5.1.0'",
      'end',
      '',
    ].join('\n');
    const synced = plugin._test.syncNativeIosSdkPodLines(prebuilt, '5.2.0');
    expect(synced).toBe(
      [
        "target 'App' do",
        `  pod 'ExponeaSDK', :git => '${gitSource}', :tag => '5.2.0'`,
        'end',
        "target 'ExponeaNotificationService' do",
        `  pod 'ExponeaSDK-Notifications', :git => '${gitSource}', :tag => '5.2.0'`,
        'end',
        "target 'ExponeaNotificationContent' do",
        `  pod 'ExponeaSDK-Notifications', :git => '${gitSource}', :tag => '5.2.0'`,
        'end',
        '',
      ].join('\n')
    );
    expect(plugin._test.syncNativeIosSdkPodLines(synced, '5.2.0')).toBe(synced);
    // After syncing, the add steps find the lines and targets and add nothing.
    expect(plugin._test.addAppTargetNativeSdkPod(synced, 'App', '5.2.0')).toBe(
      synced
    );
    expect(
      plugin._test.addExtensionPodTarget(
        synced,
        'ExponeaNotificationService',
        '5.2.0'
      )
    ).toBe(synced);
  });

  test('leaves native pod lines with another source alone', () => {
    const custom = [
      "pod 'ExponeaSDK', :path => '../sdk'",
      `pod 'ExponeaSDK', :git => '${gitSource}', :commit => 'abc123'`,
      "pod 'ExponeaSDK-Notifications', :git => 'https://example.com/fork.git', :tag => '5.1.0'",
      "pod 'ExponeaSDKHelper', '1.0.0'",
      '',
    ].join('\n');
    expect(plugin._test.syncNativeIosSdkPodLines(custom, '5.2.0')).toBe(custom);
  });
});
