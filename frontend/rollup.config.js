import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import replace from '@rollup/plugin-replace';
import serve from 'rollup-plugin-serve';
import livereload from 'rollup-plugin-livereload';

const dev = process.env.ROLLUP_WATCH === 'true';

export default {
  input: 'src/app.ts',
  output: {
    dir: 'dist',
    format: 'es',
    sourcemap: true,
  },
  plugins: [
    replace({
      'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production'),
      preventAssignment: true
    }),
    resolve(),
    typescript(),
    dev && serve({
      contentBase: ['.', 'dist'],
      historyApiFallback: true,
      port: 3000,
      host: '0.0.0.0',
    }),
    dev && livereload({ watch: 'dist' })
  ]
};
