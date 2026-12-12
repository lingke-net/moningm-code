<script lang="ts">
import { useGlobals } from '@modrinth/ui'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

export interface GeetestValidate {
	lot_number: string
	captcha_output: string
	pass_token: string
	gen_time: string
}

interface GeetestConfig {
	captchaId: string
	product: 'popup'
	nativeButton: {
		width: string
		height?: string
	}
}

interface GeetestInstance {
	appendTo: (element: HTMLElement) => void
	onReady: (callback: () => void) => void
	onSuccess: (callback: () => void) => void
	onError: (callback: (error?: unknown) => void) => void
	onClose: (callback: () => void) => void
	getValidate: () => GeetestValidate
	reset: () => void
	destroy: () => void
}

type InitGeetest4 = (config: GeetestConfig, callback: (captchaObj: GeetestInstance) => void) => void

const GEETEST_SCRIPT_URL = 'https://static.geetest.com/v4/gt4.js'

let geetestScriptPromise: Promise<void> | null = null

function getInitGeetest4(): InitGeetest4 | undefined {
	return (window as Window & { initGeetest4?: InitGeetest4 }).initGeetest4
}

function loadGeetestScript(): Promise<void> {
	if (getInitGeetest4()) {
		return Promise.resolve()
	}

	if (!geetestScriptPromise) {
		geetestScriptPromise = new Promise<void>((resolve, reject) => {
			const existingScript = document.querySelector<HTMLScriptElement>(
				`script[src="${GEETEST_SCRIPT_URL}"]`,
			)

			if (existingScript) {
				existingScript.addEventListener('load', () => resolve())
				existingScript.addEventListener('error', () =>
					reject(new Error('Failed to load the GeeTest script')),
				)
				return
			}

			const script = document.createElement('script')
			script.src = GEETEST_SCRIPT_URL
			script.async = true
			script.defer = true
			script.addEventListener('load', () => resolve())
			script.addEventListener('error', () => reject(new Error('Failed to load the GeeTest script')))
			document.head.appendChild(script)
		})

		geetestScriptPromise.catch(() => {
			geetestScriptPromise = null
		})
	}

	return geetestScriptPromise
}
</script>

<script setup lang="ts">
const captcha = defineModel<GeetestValidate | null>({ default: null })

const container = ref<HTMLElement | null>(null)
const captchaObj = shallowRef<GeetestInstance | null>(null)
let initializing = false

const { data: globals } = useGlobals()
const captchaId = computed(() => globals.value?.captcha_id)

async function initCaptcha() {
	if (initializing || captchaObj.value) {
		return
	}

	const id = captchaId.value
	if (!id || !container.value) {
		return
	}

	initializing = true
	try {
		await loadGeetestScript()

		const initGeetest4 = getInitGeetest4()
		if (!initGeetest4 || !container.value) {
			return
		}

		initGeetest4(
			{
				captchaId: id,
				product: 'popup',
				nativeButton: {
					width: '100%',
				},
			},
			(instance) => {
				captchaObj.value = instance

				if (container.value) {
					instance.appendTo(container.value)
				}

				instance.onReady(() => {})

				instance.onSuccess(() => {
					captcha.value = instance.getValidate()
				})

				instance.onError(() => {
					captcha.value = null
				})

				instance.onClose(() => {
					captcha.value = null
				})
			},
		)
	} catch (error) {
		console.error('Failed to initialize GeeTest', error)
	} finally {
		initializing = false
	}
}

function reset() {
	captcha.value = null
	captchaObj.value?.reset()
}

onMounted(() => {
	void initCaptcha()
})

watch(captchaId, () => {
	void initCaptcha()
})

onBeforeUnmount(() => {
	captchaObj.value?.destroy()
	captchaObj.value = null
})

defineExpose({ reset })
</script>

<template>
	<div ref="container" class="geetest"></div>
</template>

<style>
.geetest {
	display: flex;
	align-items: center;
	justify-content: center;
	overflow: hidden;
	border-radius: var(--radius-md);
	border: 2px solid var(--color-button-bg);
	min-height: 65px;
	width: 100%;

	> div {
		width: 100%;
	}
}
</style>
