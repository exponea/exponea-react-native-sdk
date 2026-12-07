import * as fs from 'fs';
import * as path from 'path';

// The native iOS SDK passes a universal link it opens itself (push
// notification, in-app message, content block, App Inbox) to the AppDelegate's
// application(_:continue:restorationHandler:) first, and to the scene delegate
// only when that method is missing or returns false. On React Native 0.88 and
// later RCTLinkingManager ignores the AppDelegate call in a UIScene app, so the
// bare example has to leave universal links to its scene delegate.
describe('bare example universal links on iOS', () => {
  const read = (file: string): string =>
    fs
      .readFileSync(
        path.resolve(
          __dirname,
          '..',
          '..',
          'example',
          'ios',
          'ExponeaExample',
          file
        ),
        'utf-8'
      )
      // Comments name the methods too; only code counts.
      .replace(/^\s*\/\/.*$/gm, '');

  test('the AppDelegate does not take universal links before the scene delegate', () => {
    expect(read('AppDelegate.swift')).not.toMatch(
      /\bcontinue\s+\w+\s*:\s*NSUserActivity\b/
    );
  });

  test('the SceneDelegate tracks universal links and forwards them to React Native', () => {
    const sceneDelegate = read('SceneDelegate.swift');
    expect(sceneDelegate).toContain(
      'class SceneDelegate: ExponeaSceneDelegate'
    );
    expect(sceneDelegate).toContain(
      'super.scene(scene, continue: userActivity)'
    );
    expect(sceneDelegate).toContain(
      'RCTLinkingManager.scene(scene, continue: userActivity)'
    );
  });
});
