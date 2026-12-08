const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// The qsvface modules live one level up (file: dependencies), so Metro must watch the repo
// root and resolve node_modules from both the app and the root.
const root = path.resolve(__dirname, '..');
const appNodeModules = path.resolve(__dirname, 'node_modules');

// The linked plugin keeps its own dev copy of react-native/react for its build. Metro would
// otherwise load those from inside the plugin, giving a SECOND react-native instance: the plugin
// registers its native components (requireNativeComponent) in one ViewConfig registry while the
// app's renderer looks them up in another, which throws "View config getter callback ... undefined".
// Force these singletons to always resolve from the app's node_modules.
const singletons = ['react-native', 'react'];

const defaults = getDefaultConfig(__dirname);

const config = {
  watchFolders: [root],
  resolver: {
    // Use the linked SDK source so Metro picks up fixes without a separate SDK build.
    unstable_conditionNames: [...defaults.resolver.unstable_conditionNames, 'react-native-qsvface-source'],
    nodeModulesPaths: [appNodeModules, path.resolve(root, 'node_modules')],
    resolveRequest: (context, moduleName, platform) => {
      const isSingleton = singletons.some(
        (name) => moduleName === name || moduleName.startsWith(name + '/')
      );
      if (isSingleton) {
        return context.resolveRequest(
          { ...context, originModulePath: path.join(appNodeModules, '_.js') },
          moduleName,
          platform
        );
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(defaults, config);
