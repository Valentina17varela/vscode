/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as DOM from '../../../base/browser/dom.js';
import { Button } from '../../../base/browser/ui/button/button.js';
import { HoverStyle } from '../../../base/browser/ui/hover/hover.js';
import { renderIcon } from '../../../base/browser/ui/iconLabel/iconLabels.js';
import { InputBox } from '../../../base/browser/ui/inputbox/inputBox.js';
import { Toggle } from '../../../base/browser/ui/toggle/toggle.js';
import { Codicon } from '../../../base/common/codicons.js';
import { Color } from '../../../base/common/color.js';
import { KeyCode, KeyMod } from '../../../base/common/keyCodes.js';
import { Disposable } from '../../../base/common/lifecycle.js';
import { isMacintosh, isWindows } from '../../../base/common/platform.js';
import { ThemeIcon } from '../../../base/common/themables.js';
import { localize } from '../../../nls.js';
import { IHoverService } from '../../../platform/hover/browser/hover.js';
import { IInstantiationService } from '../../../platform/instantiation/common/instantiation.js';
import { defaultButtonStyles, defaultInputBoxStyles, defaultToggleStyles } from '../../../platform/theme/browser/defaultStyles.js';
import { asCssVariable } from '../../../platform/theme/common/colorUtils.js';
import { editorBackground } from '../../../platform/theme/common/colors/editorColors.js';
import { inputBackground } from '../../../platform/theme/common/colors/inputColors.js';
import { isHighContrast } from '../../../platform/theme/common/theme.js';
import { IThemeService } from '../../../platform/theme/common/themeService.js';
import { getAppearanceIconKind, normalizeHexColor } from '../../common/appearanceCustomization/appearanceValue.js';
import { AppearanceCustomization, IEmbeddedAppearance } from './appearanceCustomization.js';
import { AppearanceCustomizationValue, IAppearanceCustomizationOptions } from './appearanceCustomizationModel.js';

export interface IAppearanceEditorState {
	readonly name: string;
	readonly icon: AppearanceCustomizationValue;
	readonly color: AppearanceCustomizationValue;
	readonly submitting: boolean;
	readonly canSubmit: boolean;
}

export interface IAppearanceEditorOptions {
	readonly namePlaceholder: string;
	readonly nameAriaLabel: string;
	readonly nameRequired?: boolean;
	readonly nameDescriptionIds?: string;
	readonly submitDescriptionId?: string;
	readonly defaultIcon: ThemeIcon;
	readonly submitLabel: string;
	readonly keyboardScope: HTMLElement;
	readonly formAccessibility?: boolean;
	readonly collapseAppearance?: boolean;
	/**
	 * Shows the name as the item's title rather than as a labeled field, after its icon as an avatar that shows and hides the
	 * appearance choices. Showing the choices opens the full icon picker.
	 */
	readonly titleStyle?: boolean;
	/** Places the appearance choices elsewhere in the host, such as after its other fields, instead of under the name. */
	readonly placeChoices?: (choices: HTMLElement) => void;
	readonly resolveColor?: (color: string) => string | undefined;
	readonly appearance: Omit<IAppearanceCustomizationOptions, 'anchor' | 'focusTarget' | 'onClose'> & Partial<Pick<IAppearanceCustomizationOptions, 'onClose'>>;
	readonly onNameChange: (name: string) => void;
	readonly onReset: () => void;
	readonly onSubmit: () => void;
	readonly onCancel: () => void;
	readonly onDidChangeHeight: () => void;
}

export const appearanceEditorSubmitKeyLabel = isMacintosh
	? localize('appearanceEditor.submitKeyMac', "Command+Enter")
	: localize('appearanceEditor.submitKey', "Ctrl+Enter");

/** The shared name, appearance choices and actions for an editable identity. */
export class AppearanceEditorWidget extends Disposable {
	readonly domNode: HTMLElement;
	readonly footer: HTMLElement;
	private readonly nameInput: InputBox;
	private readonly iconPreview: HTMLElement;
	private readonly appearanceToggle: Toggle | undefined;
	private readonly avatar: HTMLButtonElement | undefined;
	private readonly choices: HTMLElement;
	private readonly appearance: IEmbeddedAppearance;
	private readonly resetButton: Button;
	private readonly cancelButton: Button;
	private readonly submitButton: Button;
	private state: IAppearanceEditorState | undefined;

	constructor(
		body: HTMLElement,
		footer: HTMLElement,
		private readonly options: IAppearanceEditorOptions,
		@IInstantiationService instantiationService: IInstantiationService,
		@IThemeService private readonly themeService: IThemeService,
		@IHoverService hoverService: IHoverService,
	) {
		super();
		this.domNode = DOM.append(body, DOM.$('.appearance-editor-fields'));
		const nameRow = DOM.append(this.domNode, DOM.$('.appearance-editor-name'));
		if (options.titleStyle) {
			nameRow.classList.add('title');
		} else {
			DOM.append(nameRow, DOM.$('.appearance-editor-label', undefined, localize('name', "Name")));
		}
		this.nameInput = this._register(new InputBox(nameRow, undefined, {
			// A title has no field chrome until it is hovered or focused
			inputBoxStyles: options.titleStyle ? { ...defaultInputBoxStyles, inputBackground: undefined, inputBorder: 'transparent' } : defaultInputBoxStyles,
			placeholder: options.namePlaceholder,
			ariaLabel: options.nameAriaLabel,
		}));
		this.nameInput.element.classList.add('appearance-editor-name-field');
		if (options.nameRequired) {
			this.nameInput.inputElement.setAttribute('aria-required', 'true');
		}
		if (options.nameDescriptionIds) {
			this.nameInput.inputElement.setAttribute('aria-describedby', options.nameDescriptionIds);
		}
		this.nameInput.inputElement.readOnly = !options.appearance.capabilities.name || options.appearance.name?.state === 'disabled';
		if (options.titleStyle) {
			const label = localize('changeAppearance', "Change Icon and Color");
			const avatar = this.avatar = DOM.$<HTMLButtonElement>('button.appearance-editor-icon.appearance-editor-avatar', { type: 'button', 'aria-label': label });
			this.iconPreview = avatar;
			this._register(hoverService.setupDelayedHover(avatar, { content: label, style: HoverStyle.Pointer }));
			this._register(DOM.addDisposableListener(avatar, DOM.EventType.CLICK, () => this.setAppearanceVisible(!!this.choices.hidden)));
			DOM.prepend(nameRow, avatar);
			// A pencil tells that the title can be renamed; the field itself is what the keyboard reaches
			const rename = DOM.append(this.nameInput.element, renderIcon(Codicon.edit));
			rename.classList.add('appearance-editor-rename');
			rename.setAttribute('aria-hidden', 'true');
			this._register(DOM.addDisposableListener(rename, DOM.EventType.MOUSE_DOWN, event => {
				event.preventDefault();
				this.nameInput.focus();
				this.nameInput.select();
			}));
		} else if (options.collapseAppearance) {
			const toggle = this.appearanceToggle = this._register(new Toggle({
				...defaultToggleStyles,
				title: localize('appearance', "Appearance"),
				isChecked: false,
			}));
			this.iconPreview = this.appearanceToggle.domNode;
			this.iconPreview.classList.add('appearance-editor-icon', 'appearance-editor-disclosure');
			this.iconPreview.setAttribute('role', 'button');
			this._register(toggle.onChange(() => this.setAppearanceVisible(toggle.checked)));
			DOM.prepend(this.nameInput.element, this.iconPreview);
		} else {
			this.iconPreview = DOM.$('.appearance-editor-icon', { 'aria-hidden': 'true' });
			DOM.prepend(this.nameInput.element, this.iconPreview);
		}
		this._register(this.nameInput.onDidChange(value => options.onNameChange(value)));
		this._register(DOM.addStandardDisposableListener(this.nameInput.inputElement, DOM.EventType.KEY_DOWN, event => {
			if (event.browserEvent.isComposing || event.browserEvent.keyCode === 229) {
				return;
			}
			if (event.equals(KeyCode.Enter)) {
				options.onSubmit();
			} else if (event.equals(KeyCode.DownArrow)) {
				DOM.EventHelper.stop(event, true);
				this.focusAppearance('color');
			}
		}));

		const customization = this._register(instantiationService.createInstance(AppearanceCustomization));
		const panel = this.choices = DOM.$('.appearance-editor-choices');
		if (options.placeChoices) {
			panel.classList.add('placed');
			options.placeChoices(panel);
		} else {
			DOM.append(this.domNode, panel);
		}
		this.appearance = this._register(customization.embed(panel, {
			...options.appearance,
			defaultIcon: options.defaultIcon,
			focusTarget: this.nameInput.inputElement,
		}, options.onDidChangeHeight, options.appearance.onClose, options.formAccessibility ? [this.nameInput.inputElement, footer] : []));
		if (this.appearanceToggle || this.avatar) {
			this.iconPreview.setAttribute('aria-controls', this.appearance.domNode.id);
			this.setAppearanceVisible(!options.collapseAppearance, false);
		}
		if (options.formAccessibility) {
			for (const element of [this.nameInput.inputElement, footer]) {
				this._register(DOM.addDisposableListener(element, DOM.EventType.KEY_DOWN, event => this.appearance.handleAccessibilityKey(event)));
			}
		}

		this.footer = DOM.append(footer, DOM.$('.appearance-editor-footer'));
		this.resetButton = this._register(new Button(this.footer, { ...defaultButtonStyles, secondary: true }));
		this.resetButton.label = localize('resetToDefault', "Reset to Default");
		this._register(this.resetButton.onDidClick(() => {
			this.nameInput.focus();
			options.onReset();
		}));
		this.cancelButton = this._register(new Button(this.footer, { ...defaultButtonStyles, secondary: true }));
		this.cancelButton.label = localize('cancel', "Cancel");
		this._register(this.cancelButton.onDidClick(() => options.onCancel()));
		this.submitButton = this._register(new Button(this.footer, defaultButtonStyles));
		this.submitButton.label = options.submitLabel;
		this.submitButton.setTitle(localize('appearanceEditor.submitTooltip', "{0} ({1})", options.submitLabel, appearanceEditorSubmitKeyLabel));
		this._register(DOM.addStandardDisposableListener(options.keyboardScope, DOM.EventType.KEY_DOWN, event => {
			const browserEvent = event.browserEvent;
			if (browserEvent.defaultPrevented || browserEvent.isComposing || browserEvent.keyCode === 229 || !event.equals(KeyMod.CtrlCmd | KeyCode.Enter)) {
				return;
			}
			DOM.EventHelper.stop(event, true);
			if (this.submitButton.enabled && !browserEvent.repeat) {
				// Moving focus commits an in-progress hex edit just as clicking the button does.
				this.submitButton.focus();
				options.onSubmit();
			}
		}, true));
		if (options.submitDescriptionId) {
			this.submitButton.element.setAttribute('aria-describedby', options.submitDescriptionId);
		}
		this._register(this.submitButton.onDidClick(() => options.onSubmit()));
		if (isWindows) {
			this.footer.insertBefore(this.submitButton.element, this.cancelButton.element);
		}
		this._register(this.themeService.onDidColorThemeChange(() => {
			if (this.state) {
				this.updatePreview(this.state);
			}
		}));
	}

	/** The width the form needs, including its inset. */
	get preferredWidth(): number {
		const style = DOM.getComputedStyle(this.domNode);
		return Math.max(480, this.appearance.preferredWidth + parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd));
	}

	update(state: IAppearanceEditorState): void {
		this.state = state;
		if (this.nameInput.value !== state.name) {
			this.nameInput.value = state.name;
		}
		this.appearance.update({ icon: state.icon, color: state.color, name: state.name });
		this.updatePreview(state);
		this.nameInput.setEnabled(!state.submitting);
		this.appearance.setEnabled(!state.submitting);
		if (this.appearanceToggle) {
			if (state.submitting) {
				this.appearanceToggle.disable();
			} else {
				this.appearanceToggle.enable();
			}
		}
		if (this.avatar) {
			this.avatar.disabled = state.submitting;
		}
		this.resetButton.enabled = !state.submitting && (state.icon !== undefined || state.color !== undefined);
		this.cancelButton.enabled = !state.submitting;
		this.submitButton.enabled = !state.submitting && state.canSubmit;
		for (const button of [this.resetButton, this.cancelButton, this.submitButton]) {
			button.element.tabIndex = button.enabled ? 0 : -1;
		}
	}

	private updatePreview(state: IAppearanceEditorState): void {
		DOM.clearNode(this.iconPreview);
		const icon = typeof state.icon === 'string' ? state.icon : undefined;
		const kind = getAppearanceIconKind(icon);
		const glyph = kind === 'emoji' ? DOM.$('span', undefined, icon!) : renderIcon(kind === 'codicon' ? ThemeIcon.fromId(icon!) : this.options.defaultIcon);
		glyph.setAttribute('aria-hidden', 'true');
		const color = typeof state.color === 'string' ? normalizeHexColor(state.color) ?? asCssVariable(state.color) : '';
		const theme = this.themeService.getColorTheme();
		const value = typeof state.color === 'string' ? normalizeHexColor(state.color) : undefined;
		const foreground = value ? Color.fromHex(value) : typeof state.color === 'string' ? theme.getColor(state.color) : undefined;
		let background = theme.getColor(inputBackground);
		const editor = theme.getColor(editorBackground);
		if (background && editor && !background.isOpaque()) {
			background = background.makeOpaque(editor);
		}
		const textColor = foreground && background ? foreground.makeOpaque(background) : undefined;
		const nameColor = textColor && background && textColor.getContrastRatio(background) < 4.5 ? background.ensureConstrast(textColor, 4.5).toString() : color;
		const previewColor = isHighContrast(theme.type) && typeof state.color === 'string' && this.options.resolveColor ? this.options.resolveColor(state.color) ?? '' : nameColor;
		const defaultColor = this.options.appearance.defaultColor;
		glyph.style.color = kind === 'emoji' ? '' : previewColor || (defaultColor ? asCssVariable(defaultColor) : '');
		if (this.avatar) {
			this.avatar.classList.toggle('has-color', !!previewColor);
			this.avatar.style.setProperty('--appearance-editor-avatar-color', previewColor);
		}
		DOM.append(this.iconPreview, glyph);
		this.nameInput.inputElement.style.color = previewColor;
	}

	focus(): void {
		this.nameInput.focus();
	}

	focusSubmit(): void {
		this.submitButton.focus();
	}

	isSubmitFocused(): boolean {
		return DOM.isAncestorOfActiveElement(this.submitButton.element);
	}

	hasFocus(): boolean {
		return DOM.isAncestorOfActiveElement(this.domNode) || DOM.isAncestorOfActiveElement(this.choices) || DOM.isAncestorOfActiveElement(this.footer);
	}

	focusAppearance(property: 'color' | 'icon'): void {
		this.setAppearanceVisible(true);
		this.appearance.focus(property);
	}

	private setAppearanceVisible(visible: boolean, notify = true): void {
		if (this.choices.hidden === !visible && notify) {
			return;
		}
		if (!visible && DOM.isAncestorOfActiveElement(this.choices)) {
			(this.avatar ?? this.appearanceToggle)?.focus();
		}
		this.choices.hidden = !visible;
		if (this.appearanceToggle) {
			this.appearanceToggle.checked = visible;
			this.iconPreview.removeAttribute('aria-checked');
		}
		this.iconPreview.setAttribute('aria-expanded', String(visible));
		if (visible && this.avatar) {
			this.appearance.expandIcons();
		} else if (visible) {
			this.appearance.layout();
		}
		if (notify) {
			this.options.onDidChangeHeight();
			// Choices placed away from the name may open out of view
			if (visible && this.options.placeChoices) {
				this.choices.scrollIntoView({ block: 'nearest' });
			}
		}
	}

	layout(): void {
		this.appearance.layout();
	}

	override dispose(): void {
		super.dispose();
		this.domNode.remove();
		this.choices.remove();
		this.footer.remove();
	}
}
