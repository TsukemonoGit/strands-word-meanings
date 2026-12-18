import { createStrandsUi } from '../components/strands-ui';
import { StrandsDomDetector } from '../lib/detect';

export default defineContentScript({
  matches: ['https://www.nytimes.com/games/strands*'],
  runAt: 'document_idle',
  main(ctx) {
    const ui = createStrandsUi();
    ui.mount();

    const detector = new StrandsDomDetector(
      document,
      (word, kind) => {
        void ui.handleWord(word, kind);
      },
      (clue) => {
        void ui.setThemeClue(clue);
      },
    );
    detector.start();

    ctx.onInvalidated(() => {
      detector.stop();
      ui.destroy();
    });
  },
});
