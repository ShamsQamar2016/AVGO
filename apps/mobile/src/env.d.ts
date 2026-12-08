// Types Expo adds to the global scope (process.env.EXPO_PUBLIC_*, require).
/// <reference types="expo/types" />

// Metro turns an imported image into an asset id that <Image source> accepts.
declare module '*.png' {
  const asset: number;
  export default asset;
}
