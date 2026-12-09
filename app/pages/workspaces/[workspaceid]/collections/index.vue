<script setup lang="ts">
// Redirect in the router so no empty page is ever rendered and transitioned
definePageMeta({
  redirect: (to) => `/workspaces/${to.params.workspaceid}`,
});
</script>
