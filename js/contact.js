// Links such as /contact/?topic=membership arrive with the right topic already chosen.
const topic = new URLSearchParams(location.search).get('topic');
const select = document.getElementById('topic');
if ([...select.options].some((option) => option.value === topic)) select.value = topic;
