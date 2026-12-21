/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';

const cesiumSource = 'node_modules/cesium/Build/Cesium';
const cesiumBaseUrl = 'cesiumStatic';

export default defineConfig({
  define: {
    CESIUM_BASE_URL: JSON.stringify(`/${cesiumBaseUrl}/`),
  },
  resolve: {
    dedupe: ['three'],
    alias: {
      'plotly.js/dist/plotly': 'plotly.js-dist-min',
    },
  },
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        { src: `${cesiumSource}/ThirdParty`, dest: cesiumBaseUrl },
        { src: `${cesiumSource}/Workers`, dest: cesiumBaseUrl },
        { src: `${cesiumSource}/Assets`, dest: cesiumBaseUrl },
        { src: `${cesiumSource}/Widgets`, dest: cesiumBaseUrl },
      ],
    }),
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'recharts',
      'three',
      '@react-three/fiber',
      '@react-three/drei',
      'three/examples/jsm/loaders/GLTFLoader.js',
      'three/examples/jsm/loaders/OBJLoader.js',
      'three/examples/jsm/loaders/STLLoader.js',
      'three/examples/jsm/exporters/GLTFExporter.js',
      '@deck.gl/core',
      '@deck.gl/layers',
      '@deck.gl/react',
      'plotly.js-dist-min',
      'react-plotly.js',
      'cesium',
    ],
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-cesium': ['cesium'],
          'vendor-three': ['three', '@react-three/fiber', '@react-three/drei'],
          'vendor-plotly': ['plotly.js-dist-min', 'react-plotly.js'],
          'vendor-deckgl': ['@deck.gl/core', '@deck.gl/layers', '@deck.gl/react', '@deck.gl/widgets'],
          'vendor-recharts': ['recharts'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
