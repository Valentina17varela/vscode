/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Codicon } from '../../../../../base/common/codicons.js';
import { localize } from '../../../../../nls.js';
import { APPEARANCE_OTHER_COLORS, APPEARANCE_PRESET_COLORS } from '../../../../common/appearanceCustomization/appearanceValue.js';

/**
 * Preset icons that suit a workspace without a common reserved meaning, such as errors, notifications, favorites or
 * terminals, so that a random one reads as the workspace's own. They are among the first presets, which the appearance
 * choices show even in a narrow editor, so that the one picked shows as selected.
 */
export const DEFAULT_WORKSPACE_ICONS: readonly string[] = [Codicon.rocket, Codicon.beaker, Codicon.globe, Codicon.flame, Codicon.book].map(icon => icon.id);

/** Use the full theme-aware ANSI palette without adding swatches to the compact picker. */
export const DEFAULT_WORKSPACE_COLORS: readonly string[] = [...APPEARANCE_PRESET_COLORS, ...APPEARANCE_OTHER_COLORS].map(color => color.id);

/**
 * The names that a new workspace is named after by default, as a repository name generator would make them: any quality
 * paired with any kind of work, so that each reads as a project rather than a mystery word.
 */
export function getDefaultWorkspaceNames(): readonly string[] {
	const qualities = [
		localize('workspaceDefaultName.bright', "Bright"),
		localize('workspaceDefaultName.focused', "Focused"),
		localize('workspaceDefaultName.curious', "Curious"),
		localize('workspaceDefaultName.bold', "Bold"),
		localize('workspaceDefaultName.quiet', "Quiet"),
		localize('workspaceDefaultName.swift', "Swift"),
		localize('workspaceDefaultName.fresh', "Fresh"),
		localize('workspaceDefaultName.steady', "Steady"),
		localize('workspaceDefaultName.clever', "Clever"),
		localize('workspaceDefaultName.nimble', "Nimble"),
		localize('workspaceDefaultName.grand', "Grand"),
		localize('workspaceDefaultName.wild', "Wild"),
		localize('workspaceDefaultName.tidy', "Tidy"),
		localize('workspaceDefaultName.deep', "Deep"),
		localize('workspaceDefaultName.playful', "Playful"),
		localize('workspaceDefaultName.open', "Open"),
	];
	const kindsOfWork = [
		localize('workspaceDefaultName.project', "Project"),
		localize('workspaceDefaultName.exploration', "Exploration"),
		localize('workspaceDefaultName.prototype', "Prototype"),
		localize('workspaceDefaultName.experiment', "Experiment"),
		localize('workspaceDefaultName.refactor', "Refactor"),
		localize('workspaceDefaultName.sprint', "Sprint"),
		localize('workspaceDefaultName.start', "Start"),
		localize('workspaceDefaultName.build', "Build"),
		localize('workspaceDefaultName.sketch', "Sketch"),
		localize('workspaceDefaultName.draft', "Draft"),
		localize('workspaceDefaultName.plan', "Plan"),
		localize('workspaceDefaultName.idea', "Idea"),
		localize('workspaceDefaultName.cleanup', "Cleanup"),
		localize('workspaceDefaultName.dive', "Dive"),
		localize('workspaceDefaultName.quest', "Quest"),
		localize('workspaceDefaultName.study', "Study"),
	];
	return qualities.flatMap(quality => kindsOfWork.map(kind => localize({
		key: 'workspaceDefaultName.combination',
		comment: ['A generated workspace name. {0} is a quality, such as Bright, and {1} is a type of work, such as Project. Any quality can be paired with any type of work; use a construction that does not require grammatical agreement.'],
	}, "{0} {1}", quality, kind)));
}

export interface IDefaultWorkspaceAppearance {
	readonly name: string;
	readonly icon: string;
	readonly color: string;
}

/**
 * A name, icon and color for a new workspace, each picked at random from a curated pool, so that the workspace can be
 * created as is. Skip names already in use and avoid repeating the last suggestion's name, icon or color family.
 * @param random Returns a number in [0, 1), as `Math.random` does.
 */
export function getDefaultWorkspaceAppearance(existingNames: Iterable<string>, previous?: IDefaultWorkspaceAppearance, random: () => number = Math.random): IDefaultWorkspaceAppearance {
	const pick = <T>(items: readonly T[]): T => items[Math.min(Math.floor(random() * items.length), items.length - 1)];
	const taken = new Set(Array.from(existingNames, name => name.trim().toLocaleLowerCase()));
	if (previous) {
		taken.add(previous.name.toLocaleLowerCase());
	}
	const names = getDefaultWorkspaceNames();
	const unused = names.filter(name => !taken.has(name.toLocaleLowerCase()));
	let name: string;
	if (unused.length) {
		name = pick(unused);
	} else {
		const base = pick(names);
		let index = 2;
		do {
			name = localize({ key: 'workspaceDefaultName.numbered', comment: ['{0} is a default workspace name, such as Bright Project, and {1} a number that makes it unique'] }, "{0} {1}", base, index++);
		} while (taken.has(name.toLocaleLowerCase()));
	}
	const icon = pick(DEFAULT_WORKSPACE_ICONS.filter(icon => icon !== previous?.icon));
	const previousFamily = previous && getColorFamily(previous.color);
	return { name, icon, color: pick(DEFAULT_WORKSPACE_COLORS.filter(color => getColorFamily(color) !== previousFamily)) };
}

/**
 * The hue of a theme color, where the bright and normal ANSI variants are alike, and black, gray, light gray and white
 * are one neutral family, so that successive suggestions do not look the same.
 */
function getColorFamily(color: string): string {
	const hue = /^terminal\.ansi(?:Bright)?(?<hue>\w+)$/.exec(color)?.groups?.hue ?? color;
	return hue === 'Black' || hue === 'White' ? 'neutral' : hue;
}
