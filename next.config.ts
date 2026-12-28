import type { NextConfig } from 'next';
const config: NextConfig={
  serverExternalPackages:['pg','lzma'],
  outputFileTracingIncludes:{'/*':['./src/workspace.html','./src/legacy/**/*'],'/legacy/*':['./src/legacy/**/*'],'/api/*':['./src/legacy/**/*']}
};
export default config;
