import { createDocs } from "../docs-kit/docs.js";
import { content } from "./content.js";
import config from "./config.js";
import { wearPlots } from "./studio.js";

createDocs(config, content);
if (location.hash !== "#/studio-preview") wearPlots();
