import { Composition } from "remotion";
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from "../scenes";
import { Demo } from "./Demo";

export const Root = () => <Composition id="Demo" component={Demo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />;
