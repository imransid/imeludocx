import { ProjectsService } from '../projects/projects.service';
import { ImeluDocxService } from './imeludocx.service';
export declare class DocsByPathController {
    private readonly projects;
    private readonly imeluDocx;
    constructor(projects: ProjectsService, imeluDocx: ImeluDocxService);
    generateByPath(body: {
        path?: string;
        name?: string;
        force?: boolean;
        category?: string;
    }): Promise<import("./imeludocx.service").GenerateResult>;
}
