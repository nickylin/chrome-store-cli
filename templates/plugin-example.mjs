/** Example cws plugin — copy to ./cws-plugins/index.mjs or list in config.plugins */
export default {
  name: 'hello-plugin',
  version: '1.0.0',
  register({ program, logger }) {
    program
      .command('hello')
      .description('[plugin] Say hello from a community plugin')
      .action(() => {
        logger.success('Hello from chrome-store-cli plugin system!');
      });
  },
};
