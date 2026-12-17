/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { getActiveElement, isHTMLElement } from '../../../../../base/browser/dom.js';
import { localize } from '../../../../../nls.js';
import { AccessibleContentProvider, AccessibleViewProviderId, AccessibleViewType } from '../../../../../platform/accessibility/browser/accessibleView.js';
import { IAccessibleViewImplementation } from '../../../../../platform/accessibility/browser/accessibleViewRegistry.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { ServicesAccessor } from '../../../../../platform/instantiation/common/instantiation.js';
import { AccessibilityVerbositySettingId } from '../../../accessibility/browser/accessibilityConfiguration.js';
import { ContextKeyExpr } from '../../../../../platform/contextkey/common/contextkey.js';
import { AppearanceCustomizationSettings } from '../../../../browser/appearanceCustomization/appearanceCustomizationModel.js';
import { appearanceEditorSubmitKeyLabel } from '../../../../browser/appearanceCustomization/appearanceEditorWidget.js';
import { SessionWorkspaceEditorFocusedContext, SessionWorkspaceEditorIsGroupContext } from '../../common/contextkeys.js';

/**
 * Accessibility help for the Workspace editor, while it has focus: what its fields do and how the keyboard reaches the
 * actions of a folder in the Folders table.
 */
export class SessionWorkspaceEditorAccessibilityHelp implements IAccessibleViewImplementation {
	readonly priority = 130;
	readonly name = 'sessionWorkspaceEditor';
	readonly type = AccessibleViewType.Help;
	readonly when = ContextKeyExpr.and(SessionWorkspaceEditorFocusedContext, SessionWorkspaceEditorIsGroupContext.negate());

	getProvider(accessor: ServicesAccessor) {
		const inline = accessor.get(IConfigurationService).getValue(AppearanceCustomizationSettings.ENABLED) === true;
		const previouslyFocused = getActiveElement();
		const content = [
			inline
				? localize('workspaceEditorHelp.inlineOverview', "You are in the Workspace editor. A workspace is a named set of folders that sessions work in, starting in its default folder. Use Tab and Shift+Tab to move between its fields. A new workspace opens on Add Folder. Its suggested name changes to the first folder's name unless you type a name yourself.")
				: localize('workspaceEditorHelp.overview', "You are in the Workspace editor. A workspace is a named set of folders that sessions work in, starting in its default folder. Use Tab and Shift+Tab to move between its fields. Until you type a name, a new workspace is named after its default folder."),
			inline
				? localize('workspaceEditorHelp.inlineApply', "Press {0} to create or save the workspace. Cancel or Escape discards the draft.", appearanceEditorSubmitKeyLabel)
				: localize('workspaceEditorHelp.apply', "Nothing is saved until you activate Save, after the fields, for an existing workspace, or Create for a new one. Closing the editor, such as with Cancel or Escape, first asks whether to save unsaved changes."),
			...inline ? [
				localize('workspaceEditorHelp.inlineAppearance', "Use Shift+Tab from Name to reach Change Icon and Color. Press Enter or Space to show or hide the choices after the folders. In an existing workspace the choices start open. More Icons toggles the searchable icon grid, and More Colors opens the color picker."),
			] : [
				localize('workspaceEditorHelp.icon', "The Icon and Color buttons are at the start of the Name field, before the name: use Shift+Tab from Name to reach them, then Enter or Space to open the icon picker or the colors. The Reset to Default action after the icon picker's search field restores the default icon."),
				localize('workspaceEditorHelp.color', "The colors are a group of options. Use the arrow keys, Home and End to choose a color, then Enter or Escape to close them. After the colors, Choose Custom Color opens the system color picker; Left Arrow moves back to the colors."),
			],
			localize('workspaceEditorHelp.folders', "Sessions start in the folder marked Default and use its customizations, such as skills and instructions. Use {0} and {1} to move between folders, then Tab to reach Make Default or Remove Folder. Press Enter or Space to run the focused action.", '<keybinding:list.focusUp>', '<keybinding:list.focusDown>'),
			localize('workspaceEditorHelp.close', "Use {0} to close the editor. Focus returns to where it was.", '<keybinding:workbench.action.closeModalEditor>'),
		];
		return new AccessibleContentProvider(
			AccessibleViewProviderId.SessionWorkspaceEditor,
			{ type: AccessibleViewType.Help },
			() => content.join('\n'),
			() => {
				if (isHTMLElement(previouslyFocused) && previouslyFocused.isConnected) {
					previouslyFocused.focus();
				}
			},
			AccessibilityVerbositySettingId.SessionWorkspaceEditor,
		);
	}
}

/** Accessibility help for the Workspace editor while it edits a custom group of sessions: its name, icon and color. */
export class SessionGroupEditorAccessibilityHelp implements IAccessibleViewImplementation {
	readonly priority = 130;
	readonly name = 'sessionGroupEditor';
	readonly type = AccessibleViewType.Help;
	readonly when = ContextKeyExpr.and(SessionWorkspaceEditorFocusedContext, SessionWorkspaceEditorIsGroupContext);

	getProvider(accessor: ServicesAccessor) {
		const inline = accessor.get(IConfigurationService).getValue(AppearanceCustomizationSettings.ENABLED) === true;
		const previouslyFocused = getActiveElement();
		const content = [
			inline
				? localize('groupEditorHelp.inlineOverview', "You are editing a group of sessions. Use Tab and Shift+Tab to move between Name, Color, Icon and the buttons.")
				: localize('groupEditorHelp.overview', "You are editing a group of sessions. Use Tab and Shift+Tab to move between its fields: Icon, Color and Name."),
			inline
				? localize('groupEditorHelp.inlineApply', "Press {0} to create or save the group. Cancel or Escape discards the draft.", appearanceEditorSubmitKeyLabel)
				: localize('groupEditorHelp.apply', "Use Save for an existing group or Create for a new one. Closing the editor, such as with Cancel or Escape, first asks whether to save unsaved changes."),
			...inline ? [
				localize('groupEditorHelp.inlineChoices', "Use Shift+Tab from Name to reach Change Icon and Color. Press Enter or Space to show or hide the choices. In an existing group the choices start open. More Icons toggles the searchable icon grid, and More Colors opens the color picker. Reset to Default clears both color and icon."),
				localize('groupEditorHelp.inlineExpanded', "Press Enter or F2 on the hex color to edit it. Tab reaches the color field: Left and Right change saturation, Up and Down change brightness. The next Tab stop adjusts hue with the arrow keys. In More Icons, search and move through icons to select one, or enter one emoji to use it immediately."),
			] : [
				localize('groupEditorHelp.icon', "The Icon and Color buttons are at the start of the Name field, before the name: use Shift+Tab from Name to reach them, then Enter or Space to open the icon picker or the colors. The Reset to Default action after the icon picker's search field restores the default icon."),
				localize('groupEditorHelp.color', "The colors are a group of options. Use the arrow keys, Home and End to choose a color, then Enter or Escape to close them. After the colors, Choose Custom Color opens the system color picker; Left Arrow moves back to the colors."),
			],
			localize('groupEditorHelp.close', "Use {0} to close the editor. Focus returns to where it was.", '<keybinding:workbench.action.closeModalEditor>'),
		];
		return new AccessibleContentProvider(
			AccessibleViewProviderId.SessionWorkspaceEditor,
			{ type: AccessibleViewType.Help },
			() => content.join('\n'),
			() => {
				if (isHTMLElement(previouslyFocused) && previouslyFocused.isConnected) {
					previouslyFocused.focus();
				}
			},
			AccessibilityVerbositySettingId.SessionWorkspaceEditor,
		);
	}
}
