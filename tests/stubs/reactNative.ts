// Just enough of react-native for the modules the tests load under Node.
export const Image = {
  // Metro hands over an asset id; the test bootstrap's require() hands over the asset path instead.
  resolveAssetSource: (source: unknown) => ({ uri: String(source), width: 0, height: 0, scale: 1 }),
};
