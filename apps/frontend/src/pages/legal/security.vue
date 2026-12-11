<template>
	<div class="markdown-body">
		<h1>安全声明</h1>

		<p>
			本安全声明适用于 Moningm 的所有代码仓库，说明如何报告安全漏洞。
		</p>
		<h2>报告安全漏洞</h2>
		<p>
			如果你发现了安全漏洞，请告知我们，以便我们在漏洞公开前修复。
			<strong>请勿通过 GitHub Issue 公开报告安全漏洞。</strong>
		</p>
		<p>
			请将以下信息发送至
			<a href="mailto:support@modrinth.com">support@modrinth.com</a>：
		</p>
		<ul>
			<li>可观察到该漏洞的网站、页面或代码仓库</li>
			<li>漏洞的简要说明</li>
			<li>
				（可选）漏洞类型及相关的
				<a href="https://www.owasp.org/index.php/Category:OWASP_Top_Ten_2017_Project">
					OWASP 类别
				</a>
			</li>
			<li>不会造成破坏的复现或利用说明</li>
		</ul>
		<p>我们会尽力尽快回复。</p>
		<h2>受理范围</h2>
		<p>以下类型的漏洞<strong>不在</strong>受理范围内：</p>
		<ul>
			<li>
				流量型漏洞，例如通过大量请求使服务不堪重负
			</li>
			<li>
				仅指出我们的服务未完全符合“最佳实践”的报告，例如缺少安全响应标头
			</li>
		</ul>
		<p>如果不确定某个问题是否属于受理范围，仍可通过电子邮件或私信联系我们。</p>
		<hr />
		<p>
			本声明参考了
			<a href="https://www.pythondiscord.com/pages/security-notice/">
				Python Discord 安全声明</a
			>。
		</p>
		<p><em>版本：2026-03</em></p>
	</div>
</template>

<script setup>
const description =
	'Moningm 安全声明：说明如何报告安全漏洞。'

useSeoMeta({
	title: '安全声明 - Moningm',
	description,
	ogTitle: '安全声明',
	ogDescription: description,
})
</script>
