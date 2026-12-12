<template>
	<div>
		<ConfirmModal
			ref="modal_confirm"
			:title="formatMessage(messages.deleteAccountConfirmTitle)"
			:description="formatMessage(messages.deleteAccountConfirmDescription)"
			:proceed-label="formatMessage(messages.deleteAccountConfirmProceed)"
			:confirmation-text="auth.user.username"
			:has-to-type="true"
			@proceed="deleteAccount"
		/>
		<NewModal
			ref="changeEmailModal"
			width="500px"
			:header="`${auth.user.email ? formatMessage(messages.changeEmailHeaderChange) : formatMessage(messages.changeEmailHeaderAdd)}`"
		>
			<div class="flex flex-col gap-6">
				<Admonition type="info">
					{{ formatMessage(messages.emailNotPublicNotice) }}
				</Admonition>
				<div class="flex flex-col gap-2.5">
					<label for="email-input">
						<span class="text-md font-semibold text-contrast">{{
							formatMessage(messages.emailAddressLabel)
						}}</span>
					</label>
					<Input
						id="email-input"
						v-model="email"
						:maxlength="2048"
						type="email"
						:placeholder="formatMessage(messages.emailAddressPlaceholder)"
						@keyup.enter="saveEmail()"
					/>
				</div>
				<div class="flex justify-end gap-2.5">
					<Button @click="$refs.changeEmailModal.hide()">
						<XIcon />
						{{ formatMessage(commonMessages.cancelButton) }}
					</Button>
					<Button type="colored" color="brand" :disabled="!email" @click="saveEmail()">
						<SaveIcon />
						{{ formatMessage(messages.saveEmailButton) }}
					</Button>
				</div>
			</div>
		</NewModal>
		<NewModal
			ref="managePasswordModal"
			width="600px"
			:header="`${
				removePasswordMode
					? formatMessage(messages.passwordHeaderRemove)
					: auth.user.has_password
						? formatMessage(messages.passwordHeaderChange)
						: formatMessage(messages.passwordHeaderAdd)
			}`"
		>
			<div class="flex flex-col gap-6">
				<div v-if="auth.user.has_password" class="flex flex-col gap-2.5">
					<label v-if="removePasswordMode" for="old-password">
						<span class="text-md font-semibold text-contrast">{{
							formatMessage(messages.confirmPasswordLabel)
						}}</span>
					</label>
					<label v-else for="old-password">
						<span class="text-md font-semibold text-contrast">{{
							formatMessage(messages.oldPasswordLabel)
						}}</span>
					</label>
					<Input
						id="old-password"
						v-model="oldPassword"
						:maxlength="2048"
						type="password"
						autocomplete="current-password"
						:placeholder="
							removePasswordMode
								? formatMessage(messages.confirmPasswordPlaceholder)
								: formatMessage(messages.oldPasswordPlaceholder)
						"
					/>
					<span v-if="removePasswordMode" class="label__description">{{
						formatMessage(messages.confirmPasswordDescription)
					}}</span>
				</div>

				<template v-if="!removePasswordMode">
					<div class="flex flex-col gap-2.5">
						<label for="new-password"
							><span class="text-md font-semibold text-contrast">{{
								formatMessage(messages.newPasswordLabel)
							}}</span></label
						>
						<Input
							id="new-password"
							v-model="newPassword"
							:maxlength="2048"
							type="password"
							autocomplete="new-password"
							:placeholder="formatMessage(messages.newPasswordPlaceholder)"
						/>
					</div>

					<div class="flex flex-col gap-2.5">
						<label for="confirm-new-password">
							<span class="text-md font-semibold text-contrast">{{
								formatMessage(messages.confirmNewPasswordLabel)
							}}</span>
						</label>
						<Input
							id="confirm-new-password"
							v-model="confirmNewPassword"
							:maxlength="2048"
							type="password"
							autocomplete="new-password"
							:placeholder="formatMessage(messages.confirmNewPasswordPlaceholder)"
						/>
						<div
							v-if="newPassword !== confirmNewPassword && confirmNewPassword.length > 0"
							class="known-errors"
						>
							{{ formatMessage(messages.passwordsDoNotMatchError) }}
						</div>
					</div>
				</template>
				<div class="flex justify-end gap-2.5">
					<Button @click="$refs.managePasswordModal.hide()">
						<XIcon />
						{{ formatMessage(commonMessages.cancelButton) }}
					</Button>
					<template v-if="removePasswordMode">
						<Button type="colored" color="red" :disabled="!oldPassword" @click="savePassword">
							<TrashIcon />
							{{ formatMessage(messages.removePasswordButton) }}
						</Button>
					</template>
					<template v-else>
						<Button
							v-if="auth.user.has_password && auth.user.auth_providers.length > 0"
							type="colored"
							color="red"
							@click="removePasswordMode = true"
						>
							<TrashIcon />
							{{ formatMessage(messages.removePasswordButton) }}
						</Button>
						<Button
							type="colored"
							color="brand"
							:disabled="
								newPassword.length == 0 ||
								(auth.user.has_password && oldPassword.length == 0) ||
								newPassword !== confirmNewPassword
							"
							@click="savePassword"
						>
							<SaveIcon />
							{{ formatMessage(messages.savePasswordButton) }}
						</Button>
					</template>
				</div>
			</div>
		</NewModal>
		<NewModal
			ref="manageTwoFactorModal"
			width="500px"
			:header="
				formatMessage(
					auth.user.has_totp && twoFactorStep === 0
						? messages.twoFactorRemoveModalHeader
						: messages.twoFactorSetupModalHeader,
				)
			"
		>
			<div class="flex flex-col gap-6">
				<template v-if="auth.user.has_totp && twoFactorStep === 0">
					<div class="flex flex-col gap-2.5">
						<label
							id="remove-two-factor-label"
							for="two-factor-code"
							class="text-md text-center font-semibold text-contrast"
						>
							{{ formatMessage(messages.twoFactorEnterCodeLabel) }}
						</label>
						<TwoFactorAuthCodeInput
							id="two-factor-code"
							ref="removeTwoFactorCodeInput"
							v-model="twoFactorCode"
							class="mx-auto"
							allow-backup-code
							:error="twoFactorIncorrect"
							:readonly="twoFactorSubmitting"
							aria-labelledby="remove-two-factor-label"
							:aria-describedby="
								twoFactorIncorrect
									? 'remove-two-factor-description remove-two-factor-error'
									: 'remove-two-factor-description'
							"
							@update:model-value="twoFactorIncorrect = false"
							@keydown.enter.prevent="removeTwoFactor()"
						/>
						<span id="remove-two-factor-description" class="label__description text-center">
							{{ formatMessage(messages.twoFactorEnterCodeDescription) }}
						</span>
						<p
							v-if="twoFactorIncorrect"
							id="remove-two-factor-error"
							role="alert"
							class="known-errors m-0 text-center"
						>
							{{ formatMessage(messages.twoFactorIncorrectError) }}
						</p>
					</div>
					<div class="flex justify-end gap-2.5">
						<Button @click="$refs.manageTwoFactorModal.hide()">
							<XIcon />
							{{ formatMessage(commonMessages.cancelButton) }}
						</Button>
						<Button
							type="colored"
							color="red"
							:disabled="twoFactorSubmitting || !twoFactorCode"
							@click="removeTwoFactor"
						>
							<TrashIcon />
							{{ formatMessage(messages.twoFactorRemoveButton) }}
						</Button>
					</div>
				</template>
				<template v-else>
					<template v-if="twoFactorStep === 0">
						<p class="m-0">{{ formatMessage(messages.twoFactorSetupIntro) }}</p>
						<p class="m-0">
							<IntlFormatted :message-id="messages.twoFactorSetupScan">
								<template #authy-link="{ children }">
									<a class="underline" href="https://authy.com/" target="_blank" rel="noreferrer">
										<component :is="() => children" />
									</a>
								</template>
								<template #microsoft-authenticator-link="{ children }">
									<a
										class="underline"
										href="https://www.microsoft.com/en-us/security/mobile-authenticator-app"
										target="_blank"
										rel="noreferrer"
									>
										<component :is="() => children" />
									</a>
								</template>
							</IntlFormatted>
						</p>
						<qrcode-vue
							v-if="twoFactorSecret"
							:value="`otpauth://totp/${encodeURIComponent(
								auth.user.email,
							)}?secret=${twoFactorSecret}&issuer=Modrinth`"
							:size="250"
							:margin="2"
							level="H"
						/>
						<p class="m-0">
							{{ formatMessage(messages.twoFactorManualSecretPrefix) }}
							<strong>{{ twoFactorSecret }}</strong>
						</p>
					</template>
					<template v-if="twoFactorStep === 1">
						<div class="flex flex-col gap-2.5">
							<label
								id="verify-two-factor-label"
								for="verify-code"
								class="text-md font-semibold text-contrast"
							>
								{{ formatMessage(messages.twoFactorVerifyCodeLabel) }}
							</label>
							<TwoFactorAuthCodeInput
								id="verify-code"
								ref="twoFactorCodeInput"
								v-model="twoFactorCode"
								:error="twoFactorIncorrect"
								:readonly="twoFactorSubmitting"
								aria-labelledby="verify-two-factor-label"
								:aria-describedby="
									twoFactorIncorrect
										? 'verify-two-factor-description verify-two-factor-error'
										: 'verify-two-factor-description'
								"
								@update:model-value="twoFactorIncorrect = false"
								@keydown.enter.prevent="verifyTwoFactorCode()"
							/>
							<span id="verify-two-factor-description" class="label__description">{{
								formatMessage(messages.twoFactorVerifyCodeDescription)
							}}</span>
							<p
								v-if="twoFactorIncorrect"
								id="verify-two-factor-error"
								role="alert"
								class="known-errors m-0"
							>
								{{ formatMessage(messages.twoFactorIncorrectError) }}
							</p>
						</div>
					</template>
					<template v-if="twoFactorStep === 2">
						<p class="m-0">{{ formatMessage(messages.twoFactorBackupCodesIntro) }}</p>
						<p class="m-0">{{ formatMessage(messages.twoFactorBackupCodesSingleUse) }}</p>
						<ul>
							<li v-for="code in backupCodes" :key="code">{{ code }}</li>
						</ul>
					</template>
					<div class="flex justify-end gap-2.5">
						<Button
							v-if="twoFactorStep === 1"
							:disabled="twoFactorSubmitting"
							@click="twoFactorStep = 0"
						>
							<LeftArrowIcon />
							{{ formatMessage(commonMessages.backButton) }}
						</Button>
						<Button v-if="twoFactorStep !== 2" @click="$refs.manageTwoFactorModal.hide()">
							<XIcon />
							{{ formatMessage(commonMessages.cancelButton) }}
						</Button>
						<Button
							v-if="twoFactorStep <= 1"
							:disabled="twoFactorSubmitting || (twoFactorStep === 1 && twoFactorCode.length !== 6)"
							type="colored"
							color="brand"
							@click="twoFactorStep === 1 ? verifyTwoFactorCode() : (twoFactorStep = 1)"
						>
							<RightArrowIcon />
							{{ formatMessage(commonMessages.continueButton) }}
						</Button>
						<Button
							v-if="twoFactorStep === 2"
							type="colored"
							color="brand"
							@click="$refs.manageTwoFactorModal.hide()"
						>
							<CheckIcon />
							{{ formatMessage(messages.completeSetupButton) }}
						</Button>
					</div>
				</template>
			</div>
		</NewModal>
		<NewModal
			ref="manageProvidersModal"
			width="500px"
			:header="formatMessage(messages.manageProvidersModalHeader)"
		>
			<div class="flex flex-col gap-4">
				<Table :columns="manageProvidersColumns" :data="authProviders" row-key="id">
					<template #cell-provider="{ row }">
						<span class="inline-flex items-center gap-1.5">
							<component :is="row.icon" class="size-5" />
							{{ row.display }}
						</span>
					</template>
					<template #cell-actions="{ row }">
						<Button
							v-if="auth.user.auth_providers.includes(row.id)"
							class="!w-full"
							@click="handleRemoveAuthProvider(row.id)"
						>
							<TrashIcon /> {{ formatMessage(commonMessages.removeButton) }}
						</Button>
						<ButtonLink
							v-else
							:href="`${getAuthUrl(row.id, '/settings/account')}&token=${auth.token}`"
							@click.prevent="linkProvider(row.id)"
						>
							<ExternalIcon /> {{ formatMessage(messages.providerAddButton) }}
						</ButtonLink>
					</template>
				</Table>
				<div class="self-end">
					<Button @click="$refs.manageProvidersModal.hide()">
						<XIcon />
						{{ formatMessage(commonMessages.closeButton) }}
					</Button>
				</div>
			</div>
		</NewModal>
		<section id="account-standing" class="universal-card">
			<h2 class="text-2xl">{{ formatMessage(messages.accountStandingTitle) }}</h2>
			<Admonition
				v-if="removedScopes.length > 0"
				type="warning"
				:header="formatMessage(messages.accountStandingRestrictedHeader)"
			>
				<div class="flex flex-col gap-2">
					<span>{{ formatMessage(messages.accountStandingRestrictedDescription) }}</span>
					<ul class="m-0 pl-5">
						<li v-for="scope in removedScopes" :key="scope.id">
							{{ formatMessage(scope.label) }}
						</li>
					</ul>
					<span v-if="auth.user.restriction?.reason">
						<span class="font-semibold">{{
							formatMessage(messages.accountStandingReasonLabel)
						}}</span>
						{{ auth.user.restriction.reason }}
					</span>
				</div>
			</Admonition>
			<p v-else class="m-0">{{ formatMessage(messages.accountStandingGood) }}</p>
		</section>
		<section class="universal-card">
			<h2 class="text-2xl">{{ formatMessage(messages.accountSecurityTitle) }}</h2>

			<div class="adjacent-input">
				<label for="theme-selector">
					<span class="label__title">{{ formatMessage(messages.emailFieldTitle) }}</span>
					<span class="label__description">{{
						formatMessage(messages.emailFieldDescription)
					}}</span>
				</label>
				<div>
					<Button @click="openChangeEmail">
						<template v-if="auth.user.email">
							<EditIcon />
							{{ formatMessage(messages.changeEmailButton) }}
						</template>
						<template v-else>
							<PlusIcon />
							{{ formatMessage(messages.addEmailButton) }}
						</template>
					</Button>
				</div>
			</div>
			<div class="adjacent-input">
				<label for="theme-selector">
					<span class="label__title">{{ formatMessage(messages.passwordFieldTitle) }}</span>
					<span v-if="auth.user.has_password" class="label__description">
						{{
							auth.user.auth_providers.length > 0
								? formatMessage(messages.passwordDescriptionChangeOrRemove)
								: formatMessage(messages.passwordDescriptionChange)
						}}
					</span>
					<span v-else class="label__description">
						{{ formatMessage(messages.passwordDescriptionSet) }}
					</span>
				</label>
				<div>
					<Button @click="openPasswordModal">
						<KeyIcon />
						<template v-if="auth.user.has_password">{{
							formatMessage(messages.changePasswordButton)
						}}</template>
						<template v-else> {{ formatMessage(messages.addPasswordButton) }} </template>
					</Button>
				</div>
			</div>
			<div class="adjacent-input">
				<label for="theme-selector">
					<span class="label__title">{{ formatMessage(messages.twoFactorFieldTitle) }}</span>
					<span class="label__description">{{
						formatMessage(messages.twoFactorFieldDescription)
					}}</span>
				</label>
				<div>
					<Button @click="showTwoFactorModal">
						<template v-if="auth.user.has_totp">
							<TrashIcon /> {{ formatMessage(messages.twoFactorRemoveButton) }}
						</template>
						<template v-else>
							<PlusIcon /> {{ formatMessage(messages.twoFactorSetupButton) }}
						</template>
					</Button>
				</div>
			</div>
			<div class="adjacent-input">
				<label for="theme-selector">
					<span class="label__title">{{ formatMessage(messages.manageProvidersFieldTitle) }}</span>
					<span class="label__description">{{
						formatMessage(messages.manageProvidersFieldDescription)
					}}</span>
				</label>
				<div>
					<Button @click="openManageProviders">
						<SettingsIcon /> {{ formatMessage(messages.manageProvidersButton) }}
					</Button>
				</div>
			</div>
			<PasskeySettings />
		</section>

		<section id="data-export" class="universal-card">
			<h2>{{ formatMessage(messages.dataExportTitle) }}</h2>
			<p>{{ formatMessage(messages.dataExportDescription) }}</p>
			<ButtonLink v-if="generated" :href="generated" download="export.json">
				<DownloadIcon />
				{{ formatMessage(messages.downloadExportButton) }}
			</ButtonLink>
			<Button v-else :disabled="generatingExport" @click="exportData">
				<template v-if="generatingExport">
					<UpdatedIcon /> {{ formatMessage(messages.generatingExportButton) }}
				</template>
				<template v-else>
					<UpdatedIcon /> {{ formatMessage(messages.generateExportButton) }}
				</template>
			</Button>
		</section>

		<section id="delete-account" class="universal-card">
			<h2>{{ formatMessage(messages.deleteAccountSectionTitle) }}</h2>
			<p>{{ formatMessage(messages.deleteAccountSectionDescription) }}</p>
			<Button type="colored" color="red" native-type="button" @click="openDeleteAccount">
				<TrashIcon />
				{{ formatMessage(messages.deleteAccountButton) }}
			</Button>
		</section>
	</div>
</template>

<script setup>
import { getApiErrorMessage } from '@modrinth/api-client'
import {
	CheckIcon,
	DownloadIcon,
	EditIcon,
	ExternalIcon,
	LeftArrowIcon,
	PlusIcon,
	RightArrowIcon,
	SaveIcon,
	SettingsIcon,
	TrashIcon,
	UpdatedIcon,
	XIcon,
} from '@modrinth/assets'
import {
	Admonition,
	Button,
	ButtonLink,
	commonMessages,
	ConfirmModal,
	defineMessages,
	getRemovedScopes,
	injectNotificationManager,
	Input,
	IntlFormatted,
	NewModal,
	Table,
	useVIntl,
} from '@modrinth/ui'
import KeyIcon from 'assets/icons/auth/key.svg'
import DiscordIcon from 'assets/icons/auth/sso-discord.svg'
import GithubIcon from 'assets/icons/auth/sso-github.svg'
import GitLabIcon from 'assets/icons/auth/sso-gitlab.svg'
import GoogleIcon from 'assets/icons/auth/sso-google.svg'
import MicrosoftIcon from 'assets/icons/auth/sso-microsoft.svg'
import SteamIcon from 'assets/icons/auth/sso-steam.svg'
import QrcodeVue from 'qrcode.vue'
import { computed, nextTick, watch } from 'vue'

import PasskeySettings from '~/components/ui/auth/PasskeySettings.vue'
import TwoFactorAuthCodeInput from '~/components/ui/auth/TwoFactorAuthCodeInput.vue'
import { forgetStoredAccount, isSessionYoung } from '~/composables/accounts.ts'
import { getAuthUrl, removeAuthProvider } from '~/composables/auth.ts'
import { useAuthCookie } from '~/composables/auth-cookie.ts'
import {
	ensurePrivileged,
	isReauthCancelled,
	requestReauth,
	runPrivileged,
} from '~/composables/reauth.ts'

definePageMeta({
	middleware: 'auth',
})

const { addNotification } = injectNotificationManager()
const auth = await useAuth()

const { formatMessage } = useVIntl()

const removedScopes = computed(() => getRemovedScopes(auth.value.user?.restriction?.removed_perms))

const messages = defineMessages({
	accountStandingTitle: {
		id: 'settings.account.standing.title',
		defaultMessage: '账号状态',
	},
	accountStandingGood: {
		id: 'settings.account.standing.good',
		defaultMessage: '你的账号状态良好。',
	},
	accountStandingRestrictedHeader: {
		id: 'settings.account.standing.restricted.header',
		defaultMessage: '你的账号已被限制',
	},
	accountStandingRestrictedDescription: {
		id: 'settings.account.standing.restricted.description',
		defaultMessage: '管理员已从你的账号中移除以下权限：',
	},
	accountStandingReasonLabel: {
		id: 'settings.account.standing.reason-label',
		defaultMessage: '原因：',
	},
	deleteAccountConfirmTitle: {
		id: 'settings.account.delete.confirm.title',
		defaultMessage: '确定要删除你的账号吗？',
	},
	deleteAccountConfirmDescription: {
		id: 'settings.account.delete.confirm.description',
		defaultMessage:
			'这将**立即删除你的所有用户数据和关注**。这不会删除你的项目。删除账号后无法撤销。<br><br>如果你需要账号方面的帮助，请前往 [Modrinth Discord](https://discord.modrinth.com) 获取支持。',
	},
	deleteAccountConfirmProceed: {
		id: 'settings.account.delete.confirm.proceed',
		defaultMessage: '删除此账号',
	},
	changeEmailHeaderChange: {
		id: 'settings.account.email.modal.header.change',
		defaultMessage: '更改邮箱',
	},
	changeEmailHeaderAdd: {
		id: 'settings.account.email.modal.header.add',
		defaultMessage: '添加邮箱',
	},
	emailNotPublicNotice: {
		id: 'settings.account.email.modal.notice',
		defaultMessage: '你的账号信息不会公开展示。',
	},
	emailAddressLabel: {
		id: 'settings.account.email.field.label',
		defaultMessage: '邮箱地址',
	},
	emailAddressPlaceholder: {
		id: 'settings.account.email.field.placeholder',
		defaultMessage: '请输入你的邮箱地址...',
	},
	saveEmailButton: {
		id: 'settings.account.email.action.save',
		defaultMessage: '保存邮箱',
	},
	passwordHeaderRemove: {
		id: 'settings.account.password.modal.header.remove',
		defaultMessage: '移除密码',
	},
	passwordHeaderChange: {
		id: 'settings.account.password.modal.header.change',
		defaultMessage: '更改密码',
	},
	passwordHeaderAdd: {
		id: 'settings.account.password.modal.header.add',
		defaultMessage: '添加密码',
	},
	passwordsDoNotMatchError: {
		id: 'settings.account.password.error.mismatch',
		defaultMessage: '输入的密码不一致！',
	},
	confirmPasswordLabel: {
		id: 'settings.account.password.field.confirm-current.label',
		defaultMessage: '确认密码',
	},
	confirmPasswordDescription: {
		id: 'settings.account.password.field.confirm-current.description',
		defaultMessage: '请输入你的密码以继续。',
	},
	oldPasswordLabel: {
		id: 'settings.account.password.field.old.label',
		defaultMessage: '旧密码',
	},
	confirmPasswordPlaceholder: {
		id: 'settings.account.password.field.confirm-current.placeholder',
		defaultMessage: '确认密码',
	},
	oldPasswordPlaceholder: {
		id: 'settings.account.password.field.old.placeholder',
		defaultMessage: '旧密码',
	},
	newPasswordLabel: {
		id: 'settings.account.password.field.new.label',
		defaultMessage: '新密码',
	},
	newPasswordPlaceholder: {
		id: 'settings.account.password.field.new.placeholder',
		defaultMessage: '新密码',
	},
	confirmNewPasswordLabel: {
		id: 'settings.account.password.field.confirm-new.label',
		defaultMessage: '确认新密码',
	},
	confirmNewPasswordPlaceholder: {
		id: 'settings.account.password.field.confirm-new.placeholder',
		defaultMessage: '确认新密码',
	},
	removePasswordButton: {
		id: 'settings.account.password.action.remove',
		defaultMessage: '移除密码',
	},
	savePasswordButton: {
		id: 'settings.account.password.action.save',
		defaultMessage: '保存密码',
	},
	accountSecurityTitle: {
		id: 'settings.account.security.title',
		defaultMessage: '账号安全',
	},
	emailFieldTitle: {
		id: 'settings.account.security.email.title',
		defaultMessage: '邮箱',
	},
	emailFieldDescription: {
		id: 'settings.account.security.email.description',
		defaultMessage: '更改与你的账号关联的邮箱。',
	},
	changeEmailButton: {
		id: 'settings.account.security.email.action.change',
		defaultMessage: '更改邮箱',
	},
	addEmailButton: {
		id: 'settings.account.security.email.action.add',
		defaultMessage: '添加邮箱',
	},
	passwordFieldTitle: {
		id: 'settings.account.security.password.title',
		defaultMessage: '密码',
	},
	passwordDescriptionChange: {
		id: 'settings.account.security.password.description.change',
		defaultMessage: '更改用于登录你的账号的密码。',
	},
	passwordDescriptionChangeOrRemove: {
		id: 'settings.account.security.password.description.change-or-remove',
		defaultMessage: '更改或移除用于登录你的账号的密码。',
	},
	passwordDescriptionSet: {
		id: 'settings.account.security.password.description.set',
		defaultMessage: '设置一个固定密码，用于登录你的账号。',
	},
	changePasswordButton: {
		id: 'settings.account.security.password.action.change',
		defaultMessage: '更改密码',
	},
	addPasswordButton: {
		id: 'settings.account.security.password.action.add',
		defaultMessage: '添加密码',
	},
	twoFactorFieldTitle: {
		id: 'settings.account.security.two-factor.title',
		defaultMessage: '双重身份验证',
	},
	twoFactorFieldDescription: {
		id: 'settings.account.security.two-factor.description',
		defaultMessage: '在登录时为你的账号增加一层额外的安全保障。',
	},
	twoFactorSetupButton: {
		id: 'settings.account.security.two-factor.action.setup',
		defaultMessage: '设置双重验证',
	},
	twoFactorSetupModalHeader: {
		id: 'settings.account.security.two-factor.modal.setup.header',
		defaultMessage: '设置双重验证',
	},
	twoFactorEnterCodeLabel: {
		id: 'settings.account.two-factor.field.code.label',
		defaultMessage: '输入双重验证代码',
	},
	twoFactorEnterCodeDescription: {
		id: 'settings.account.two-factor.field.code.description',
		defaultMessage: '输入身份验证器应用中的代码，或使用一个备用代码。',
	},
	twoFactorIncorrectError: {
		id: 'settings.account.two-factor.error.incorrect-code',
		defaultMessage: '输入的代码不正确！',
	},
	twoFactorRemoveButton: {
		id: 'settings.account.security.two-factor.action.remove',
		defaultMessage: '移除双重验证',
	},
	twoFactorRemoveModalHeader: {
		id: 'settings.account.security.two-factor.modal.remove.header',
		defaultMessage: '移除双重验证',
	},
	twoFactorSetupIntro: {
		id: 'settings.account.two-factor.setup.intro',
		defaultMessage: '双重身份验证要求你在登录时使用第二台设备，从而保障账号安全。',
	},
	twoFactorSetupScan: {
		id: 'settings.account.two-factor.setup.scan',
		defaultMessage:
			'使用 <authy-link>Authy</authy-link>、<microsoft-authenticator-link>Microsoft Authenticator</microsoft-authenticator-link> 或任何其他双重验证应用扫描二维码以开始。',
	},
	twoFactorManualSecretPrefix: {
		id: 'settings.account.two-factor.setup.manual-secret',
		defaultMessage: '如果二维码无法扫描，你可以手动输入密钥：',
	},
	twoFactorVerifyCodeLabel: {
		id: 'settings.account.two-factor.verify.label',
		defaultMessage: '验证代码',
	},
	twoFactorVerifyCodeDescription: {
		id: 'settings.account.two-factor.verify.description',
		defaultMessage: '输入身份验证器中的一次性代码以验证访问权限。',
	},
	twoFactorBackupCodesIntro: {
		id: 'settings.account.two-factor.backup.intro',
		defaultMessage:
			'请下载这些备用代码，并将其保存在安全的地方。如果你无法访问自己的设备，可以用它们代替双重验证代码！请像保护密码一样保护这些代码。',
	},
	twoFactorBackupCodesSingleUse: {
		id: 'settings.account.two-factor.backup.single-use',
		defaultMessage: '备用代码只能使用一次。',
	},
	completeSetupButton: {
		id: 'settings.account.button.complete-setup',
		defaultMessage: '完成设置',
	},
	manageProvidersModalHeader: {
		id: 'settings.account.providers.modal.header',
		defaultMessage: '身份验证方式',
	},
	providersTableProvider: {
		id: 'settings.account.providers.table.provider',
		defaultMessage: '提供商',
	},
	providersTableActions: {
		id: 'settings.account.providers.table.actions',
		defaultMessage: '操作',
	},
	providerAddButton: {
		id: 'settings.account.providers.action.add',
		defaultMessage: '添加',
	},
	manageProvidersFieldTitle: {
		id: 'settings.account.security.providers.title',
		defaultMessage: '管理身份验证方式',
	},
	manageProvidersFieldDescription: {
		id: 'settings.account.security.providers.description',
		defaultMessage:
			'在你的账号中添加或移除登录方式，包括 GitHub、GitLab、Microsoft、Discord、Steam 和 Google。',
	},
	manageProvidersButton: {
		id: 'settings.account.security.providers.action.manage',
		defaultMessage: '管理登录方式',
	},
	dataExportTitle: {
		id: 'settings.account.data-export.title',
		defaultMessage: '数据导出',
	},
	dataExportDescription: {
		id: 'settings.account.data-export.description',
		defaultMessage:
			'申请获取你上传到 Modrinth 的所有个人数据的副本。此过程可能需要几分钟才能完成。',
	},
	downloadExportButton: {
		id: 'settings.account.data-export.action.download',
		defaultMessage: '下载导出文件',
	},
	generatingExportButton: {
		id: 'settings.account.data-export.action.generating',
		defaultMessage: '正在生成导出文件...',
	},
	generateExportButton: {
		id: 'settings.account.data-export.action.generate',
		defaultMessage: '生成导出文件',
	},
	deleteAccountSectionTitle: {
		id: 'settings.account.delete.section.title',
		defaultMessage: '删除账号',
	},
	deleteAccountSectionDescription: {
		id: 'settings.account.delete.section.description',
		defaultMessage:
			'账号一旦删除便无法恢复。删除账号会从我们的服务器上移除所有关联数据（项目除外）。',
	},
	deleteAccountButton: {
		id: 'settings.account.delete.section.action',
		defaultMessage: '删除账号',
	},
})

const changeEmailModal = ref()
const manageProvidersModal = ref()
const modal_confirm = ref()
const email = ref(auth.value.user.email)

async function openChangeEmail() {
	if (!(await ensurePrivileged(Boolean(auth.value.user.email)))) return
	changeEmailModal.value.show()
}

async function openManageProviders() {
	if (!(await ensurePrivileged())) return
	manageProvidersModal.value.show()
}

async function openDeleteAccount() {
	if (!(await ensurePrivileged())) return
	modal_confirm.value.show()
}

async function saveEmail() {
	if (!email.value) {
		return
	}

	startLoading()
	try {
		await runPrivileged(async () => {
			await useBaseFetch(`auth/email`, {
				method: 'PATCH',
				body: {
					email: email.value,
				},
			})
		}, Boolean(auth.value.user.email))
		changeEmailModal.value.hide()
		await useAuth(auth.value.token)
	} catch (err) {
		if (!isReauthCancelled(err)) {
			addNotification({
				title: formatMessage(commonMessages.errorNotificationTitle),
				text: getApiErrorMessage(err),
				type: 'error',
			})
		}
	}
	stopLoading()
}

async function linkProvider(provider) {
	const url = getAuthUrl(provider, '/settings/account')
	if (isSessionYoung(auth.value.token) !== true) {
		try {
			await requestReauth()
		} catch (error) {
			if (isReauthCancelled(error)) {
				return
			}
			throw error
		}
	}
	window.location.href = `${url}&token=${auth.value.token}`
}

async function handleRemoveAuthProvider(provider) {
	try {
		await removeAuthProvider(provider)
	} catch (error) {
		if (isReauthCancelled(error)) {
			return
		}
		handleError(error)
	}
}

const managePasswordModal = ref()
const removePasswordMode = ref(false)
const oldPassword = ref('')
const newPassword = ref('')
const confirmNewPassword = ref('')

async function openPasswordModal() {
	if (!(await ensurePrivileged())) return
	oldPassword.value = ''
	newPassword.value = ''
	confirmNewPassword.value = ''
	removePasswordMode.value = false
	managePasswordModal.value.show()
}

async function savePassword() {
	if (newPassword.value !== confirmNewPassword.value) {
		return
	}

	startLoading()
	try {
		await runPrivileged(async () => {
			await useBaseFetch(`auth/password`, {
				method: 'PATCH',
				body: {
					old_password: auth.value.user.has_password ? oldPassword.value : null,
					new_password: removePasswordMode.value ? null : newPassword.value,
				},
			})
		})
		managePasswordModal.value.hide()
		await useAuth(auth.value.token)
	} catch (err) {
		if (!isReauthCancelled(err)) {
			addNotification({
				title: formatMessage(commonMessages.errorNotificationTitle),
				text: getApiErrorMessage(err),
				type: 'error',
			})
		}
	}
	stopLoading()
}

const manageTwoFactorModal = ref()
const twoFactorSecret = ref(null)
const twoFactorFlow = ref(null)
const twoFactorStep = ref(0)
const twoFactorCodeInput = ref()
const removeTwoFactorCodeInput = ref()
const twoFactorSubmitting = ref(false)
async function showTwoFactorModal() {
	if (!(await ensurePrivileged())) return
	twoFactorStep.value = 0
	twoFactorCode.value = ''
	twoFactorIncorrect.value = false
	if (auth.value.user.has_totp) {
		await nextTick()
		removeTwoFactorCodeInput.value?.clear()
		manageTwoFactorModal.value.show()
		return
	}

	twoFactorSecret.value = null
	twoFactorFlow.value = null
	backupCodes.value = []

	startLoading()
	try {
		await runPrivileged(async () => {
			const res = await useBaseFetch('auth/2fa/get_secret', {
				method: 'POST',
			})

			twoFactorSecret.value = res.secret
			twoFactorFlow.value = res.flow
		})
	} catch (err) {
		stopLoading()
		if (isReauthCancelled(err)) {
			return
		}
		addNotification({
			title: formatMessage(commonMessages.errorNotificationTitle),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}
	stopLoading()
	manageTwoFactorModal.value.show()
}

const twoFactorIncorrect = ref(false)
const twoFactorCode = ref('')
const backupCodes = ref([])

watch(twoFactorStep, async (step) => {
	twoFactorCode.value = ''
	twoFactorIncorrect.value = false
	if (step !== 1) {
		return
	}

	await nextTick()
	twoFactorCodeInput.value?.focus()
})

async function verifyTwoFactorCode() {
	if (twoFactorSubmitting.value || !/^\d{6}$/.test(twoFactorCode.value)) return
	twoFactorSubmitting.value = true
	twoFactorIncorrect.value = false
	startLoading()
	try {
		await runPrivileged(async () => {
			const res = await useBaseFetch('auth/2fa', {
				method: 'POST',
				body: {
					code: twoFactorCode.value ? twoFactorCode.value : '',
					flow: twoFactorFlow.value,
				},
			})

			backupCodes.value = res.backup_codes
			twoFactorStep.value = 2
		})
		await useAuth(auth.value.token)
	} catch (err) {
		if (!isReauthCancelled(err)) {
			twoFactorIncorrect.value = true
		}
	} finally {
		twoFactorSubmitting.value = false
		stopLoading()
	}
}

async function removeTwoFactor() {
	if (twoFactorSubmitting.value || !twoFactorCode.value) return
	twoFactorSubmitting.value = true
	twoFactorIncorrect.value = false
	startLoading()
	try {
		await runPrivileged(async () => {
			await useBaseFetch('auth/2fa', {
				method: 'DELETE',
				body: {
					code: twoFactorCode.value ? twoFactorCode.value.toString() : '',
				},
			})
		})
		manageTwoFactorModal.value.hide()
		await useAuth(auth.value.token)
	} catch (err) {
		if (!isReauthCancelled(err)) {
			twoFactorIncorrect.value = true
		}
	} finally {
		twoFactorSubmitting.value = false
		stopLoading()
	}
}

const authProviders = [
	{
		id: 'github',
		display: 'GitHub',
		icon: GithubIcon,
	},
	{
		id: 'gitlab',
		display: 'GitLab',
		icon: GitLabIcon,
	},
	{
		id: 'steam',
		display: 'Steam',
		icon: SteamIcon,
	},
	{
		id: 'discord',
		display: 'Discord',
		icon: DiscordIcon,
	},
	{
		id: 'microsoft',
		display: 'Microsoft',
		icon: MicrosoftIcon,
	},
	{
		id: 'google',
		display: 'Google',
		icon: GoogleIcon,
	},
]
const manageProvidersColumns = computed(() => [
	{
		key: 'provider',
		label: formatMessage(messages.providersTableProvider),
	},
	{
		key: 'actions',
		label: formatMessage(messages.providersTableActions),
		align: 'right',
		width: '10rem',
	},
])

async function deleteAccount() {
	startLoading()
	try {
		await runPrivileged(async () => {
			await useBaseFetch(`user/${auth.value.user.id}`, {
				method: 'DELETE',
			})
		})
	} catch (err) {
		if (isReauthCancelled(err)) {
			stopLoading()
			return
		}
		addNotification({
			title: formatMessage(commonMessages.errorNotificationTitle),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}

	forgetStoredAccount(auth.value.user.id)
	useAuthCookie().value = null
	window.location.href = '/'

	stopLoading()
}

const generatingExport = ref(false)
const generated = ref()
async function exportData() {
	startLoading()
	generatingExport.value = true
	try {
		const res = await useBaseFetch('gdpr/export', {
			method: 'POST',
			internal: true,
		})

		const jsonString = JSON.stringify(res, null, 2)

		const blob = new Blob([jsonString], { type: 'application/json' })
		generated.value = URL.createObjectURL(blob)
	} catch (err) {
		addNotification({
			title: formatMessage(commonMessages.errorNotificationTitle),
			text: getApiErrorMessage(err),
			type: 'error',
		})
	}

	generatingExport.value = false
	stopLoading()
}
</script>
<style lang="scss" scoped>
canvas {
	margin: 0 auto;
	border-radius: var(--size-rounded-card);
}
</style>
