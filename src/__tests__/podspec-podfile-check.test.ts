import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

// Evaluates the real podspec with stand-ins for the CocoaPods classes it
// touches, and returns the warnings it raises for a given Podfile.
const root = path.resolve(__dirname, '..', '..');
const podspec = path.join(root, 'react-native-exponea-sdk.podspec');
const gitSource = 'https://github.com/exponea/exponea-ios-sdk.git';
const privateSpecRepo = 'https://git.example.com/ios/specs.git';

const harness = `
require 'json'
WARNINGS = []
PODFILE = JSON.parse(ARGV[1])
module Pod
  Requirement = Struct.new(:requirements)
  Dependency = Struct.new(:root_name, :external_source, :podspec_repo, :requirement)
  class TargetDefinition
    attr_reader :name, :non_inherited_dependencies
    def initialize(name, pods, parent, root)
      @name, @non_inherited_dependencies, @parent, @root = name, pods, parent, root
    end
    def root?; @root; end
    # As in CocoaPods, a nested target also lists the pods it inherits.
    def dependencies
      @parent ? non_inherited_dependencies + @parent.dependencies : non_inherited_dependencies
    end
  end
  class Podfile
    def target_definition_list
      targets = {}
      PODFILE['targets'].map do |target|
        pods = target['pods'].map do |pod|
          source = pod['source'] && pod['source'].transform_keys(&:to_sym)
          requirements = pod['version'] ? [['=', pod['version']]] : [['>=', '0']]
          Dependency.new(pod['name'], source, pod['repo'], Requirement.new(requirements))
        end
        targets[target['name']] =
          TargetDefinition.new(target['name'], pods, targets[target['parent']], target['root'] == true)
      end
    end
    def sources
      raise 'unexpected CocoaPods internals' if PODFILE['broken']
      PODFILE['sources'] || []
    end
    def plugins; PODFILE['plugins'] || {}; end
  end
  class Config
    def self.instance; @instance ||= new; end
    def initialize; @podfile = Podfile.new unless PODFILE.nil?; end
    def podfile; raise 'the podspec must not load the Podfile itself'; end
  end
  module UI
    def self.warn(message, *_rest); WARNINGS << message; end
  end
  class Spec
    def self.new
      spec = allocate
      spec.instance_variable_set(:@dependencies, {})
      yield spec
      spec
    end
    def dependency(name, *requirements); @dependencies[name] = requirements; end
    def attributes_hash; { 'dependencies' => @dependencies }; end
    def test_spec(*_args); end
    def method_missing(_name, *_args); end
    def respond_to_missing?(*_args); true; end
  end
end
def install_modules_dependencies(_spec); end
2.times { load ARGV[0] }
puts JSON.generate(WARNINGS)
`;

type Pod = {
  name: string;
  // :git/:tag or :path of the Podfile line
  source?: Record<string, string>;
  // :source of the Podfile line
  repo?: string;
  // exact version of the Podfile line
  version?: string;
};
// A nested target names its parent, which has to come before it. The root
// target holds the pods declared outside any target.
type Target = { name: string; pods: Pod[]; parent?: string; root?: boolean };
type Podfile = {
  targets: Target[];
  sources?: string[];
  plugins?: Record<string, unknown>;
  // makes a CocoaPods call of the check raise
  broken?: boolean;
};

const hasRuby = spawnSync('ruby', ['--version']).status === 0;
const describeWithRuby = hasRuby ? describe : describe.skip;

function warningsFor(podfile: Podfile | Target[] | null): string[] {
  const env = { ...process.env };
  delete env.USE_FRAMEWORKS;
  const input = Array.isArray(podfile) ? { targets: podfile } : podfile;
  const result = spawnSync(
    'ruby',
    ['-e', harness, podspec, JSON.stringify(input)],
    { encoding: 'utf-8', env }
  );
  if (result.status !== 0) {
    throw new Error(result.stderr);
  }
  return JSON.parse(result.stdout);
}

describeWithRuby('podspec check of the native pods in the Podfile', () => {
  const version =
    fs
      .readFileSync(podspec, 'utf-8')
      .match(/s\.dependency\s+"ExponeaSDK",\s*"([^"]+)"/)?.[1] ?? '';
  const fromGit = (name: string, tag: string = version): Pod => ({
    name,
    source: { git: gitSource, tag },
  });
  const extensionSentence = 'A notification extension on another version';

  test('stays silent when every native pod uses the required tag', () => {
    expect(
      warningsFor([
        { name: 'App', pods: [fromGit('ExponeaSDK'), { name: 'Other' }] },
        { name: 'AppTests', pods: [], parent: 'App' },
        { name: 'Extensions', pods: [fromGit('ExponeaSDK-Notifications')] },
        { name: 'Service', pods: [], parent: 'Extensions' },
        { name: 'Content', pods: [], parent: 'Extensions' },
      ])
    ).toEqual([]);
  });

  test('names the Podfile lines once when the ExponeaSDK pod is missing', () => {
    const warnings = warningsFor([{ name: 'App', pods: [] }]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(
      `pod 'ExponeaSDK', :git => '${gitSource}', :tag => '${version}'`
    );
    expect(warnings[0]).toContain(
      `pod 'ExponeaSDK-Notifications', :git => '${gitSource}', :tag => '${version}'`
    );
  });

  test('names the Podfile lines when a native pod has no source', () => {
    const warnings = warningsFor([
      { name: 'App', pods: [fromGit('ExponeaSDK')] },
      { name: 'Service', pods: [{ name: 'ExponeaSDK-Notifications' }] },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(`:tag => '${version}'`);
  });

  test.each([
    ['https://cdn.cocoapods.org/'],
    ['https://github.com/CocoaPods/Specs.git'],
    ['trunk'],
  ])('still names the Podfile lines when the only source is %s', (source) => {
    const warnings = warningsFor({
      sources: [source],
      targets: [{ name: 'App', pods: [{ name: 'ExponeaSDK', version }] }],
    });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(`:git => '${gitSource}'`);
  });

  test('names the Podfile lines once for trunk pods on another version', () => {
    const warnings = warningsFor([
      { name: 'App', pods: [{ name: 'ExponeaSDK', version: '0.0.1' }] },
      {
        name: 'Service',
        pods: [{ name: 'ExponeaSDK-Notifications', version: '0.0.1' }],
      },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(`:git => '${gitSource}'`);
  });

  describe('with a spec repository other than trunk', () => {
    test('accepts native pods without a git source', () => {
      expect(
        warningsFor({
          sources: [privateSpecRepo, 'https://cdn.cocoapods.org/'],
          targets: [
            { name: 'App', pods: [{ name: 'ExponeaSDK', version }] },
            {
              name: 'Service',
              pods: [{ name: 'ExponeaSDK-Notifications', version }],
            },
          ],
        })
      ).toEqual([]);
    });

    test('accepts a Podfile without native pod lines', () => {
      expect(
        warningsFor({
          sources: [privateSpecRepo],
          targets: [{ name: 'App', pods: [] }],
        })
      ).toEqual([]);
    });

    test('accepts native pods that name their spec repository', () => {
      expect(
        warningsFor([
          {
            name: 'App',
            pods: [{ name: 'ExponeaSDK', version, repo: privateSpecRepo }],
          },
        ])
      ).toEqual([]);
    });

    test('accepts sources that a CocoaPods plugin provides', () => {
      expect(
        warningsFor({
          plugins: { 'cocoapods-art': { sources: ['company-pods'] } },
          targets: [{ name: 'App', pods: [{ name: 'ExponeaSDK', version }] }],
        })
      ).toEqual([]);
    });

    test('names the target whose extension pod is pinned to another version', () => {
      const warnings = warningsFor({
        sources: [privateSpecRepo],
        targets: [
          { name: 'App', pods: [{ name: 'ExponeaSDK', version }] },
          {
            name: 'Service',
            pods: [{ name: 'ExponeaSDK-Notifications', version: '0.0.1' }],
          },
        ],
      });
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("Target 'Service'");
      expect(warnings[0]).toContain("at version '0.0.1'");
      expect(warnings[0]).toContain(`Set the version to '${version}'`);
      expect(warnings[0]).toContain(extensionSentence);
      expect(warnings[0]).not.toContain(':git');
    });
  });

  test('names the target whose extension pod is on another tag', () => {
    const warnings = warningsFor([
      { name: 'App', pods: [fromGit('ExponeaSDK')] },
      { name: 'Service', pods: [fromGit('ExponeaSDK-Notifications', '0.0.1')] },
      { name: 'Content', pods: [fromGit('ExponeaSDK-Notifications')] },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("Target 'Service'");
    expect(warnings[0]).toContain("at tag '0.0.1'");
    expect(warnings[0]).toContain(`requires ${version}`);
    expect(warnings[0]).toContain(`Set :tag => '${version}'`);
    expect(warnings[0]).toContain(extensionSentence);
  });

  test('does not mention extensions for the app pod on another tag', () => {
    const warnings = warningsFor([
      { name: 'App', pods: [fromGit('ExponeaSDK', '0.0.1')] },
      { name: 'Service', pods: [fromGit('ExponeaSDK-Notifications')] },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("Target 'App' installs ExponeaSDK at tag");
    expect(warnings[0]).not.toContain(extensionSentence);
  });

  test('reports a line once when nested targets inherit it', () => {
    const warnings = warningsFor([
      { name: 'App', pods: [fromGit('ExponeaSDK', '0.0.1')] },
      { name: 'AppTests', pods: [], parent: 'App' },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("Target 'App'");
  });

  test('reports a line of a shared parent target once, under the parent', () => {
    const warnings = warningsFor([
      { name: 'App', pods: [fromGit('ExponeaSDK')] },
      {
        name: 'Extensions',
        pods: [fromGit('ExponeaSDK-Notifications', '0.0.1')],
      },
      { name: 'Service', pods: [], parent: 'Extensions' },
      { name: 'Content', pods: [], parent: 'Extensions' },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("Target 'Extensions'");
    expect(warnings[0]).toContain(extensionSentence);
  });

  test('names the top level of the Podfile for a line outside any target', () => {
    const warnings = warningsFor([
      { name: 'Pods', pods: [fromGit('ExponeaSDK', '0.0.1')], root: true },
      { name: 'App', pods: [], parent: 'Pods' },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('The top level of the Podfile installs');
    expect(warnings[0]).not.toContain("Target 'Pods'");
  });

  test('does not load a Podfile that CocoaPods has not loaded yet', () => {
    expect(warningsFor(null)).toEqual([]);
  });

  test('does not fail the install when CocoaPods behaves unexpectedly', () => {
    expect(
      warningsFor({ broken: true, targets: [{ name: 'App', pods: [] }] })
    ).toEqual([]);
  });

  test('accepts a native pod from a source without a tag', () => {
    expect(
      warningsFor([
        {
          name: 'App',
          pods: [{ name: 'ExponeaSDK', source: { path: '../ios-sdk' } }],
        },
      ])
    ).toEqual([]);
  });
});
