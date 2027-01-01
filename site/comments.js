(function () {
  const containers = Array.from(document.querySelectorAll('.github-issue-comments'));
  if (!containers.length || !window.fetch) return;

  const copy = {
    en: {
      title: 'Comments',
      subtitle: 'Each GitHub issue is one comment, loaded live in your browser.',
      newComment: 'Join discussion',
      loading: 'Loading comments from GitHub...',
      empty: 'No issues yet. Open one to start the thread.',
      error: 'Could not load GitHub issues right now.',
      reply: 'Reply',
      reactions: 'Reactions',
      viewThread: 'View thread',
      replyLink: 'permalink',
      powered: 'Powered by GitHub Issues',
      replies: 'replies',
      repliesError: 'Could not load replies.',
    },
    zh: {
      title: '评论',
      subtitle: '每个 GitHub issue 是一条评论，页面打开时动态加载。',
      newComment: '参与讨论',
      loading: '正在从 GitHub 加载评论...',
      empty: '还没有 issue。开一个就会出现在这里。',
      error: '现在没能加载 GitHub Issues。',
      reply: '回复',
      reactions: '表情反应',
      viewThread: '查看讨论',
      replyLink: '链接',
      powered: '由 GitHub Issues 驱动',
      replies: '条回复',
      repliesError: '没能加载这条下面的回复。',
    },
  };
  const issueCommentRequests = new Map();

  function t(lang) {
    return copy[lang === 'zh' ? 'zh' : 'en'];
  }

  function escapeHtml(value) {
    return String(value || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function formatDate(value, lang) {
    try {
      return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(value));
    } catch (_) {
      return value ? value.slice(0, 10) : '';
    }
  }

  function countLabel(count, lang) {
    if (count === null) return t(lang).title;
    if (lang === 'zh') return `${count} 条评论`;
    return count === 1 ? '1 Comment' : `${count} Comments`;
  }

  function headerHtml(container, lang, count) {
    const repo = container.dataset.repo || 'Trinkle23897/learning-beyond-gradients';
    const issueUrl = `https://github.com/${repo}/issues/new`;
    const text = t(lang);
    return `<div class="github-comments-head">
      <div>
        <p class="github-comments-count">${escapeHtml(countLabel(count, lang))}</p>
        <p class="github-comments-subtitle">${escapeHtml(text.subtitle)}</p>
        <p class="github-comments-powered">${escapeHtml(text.powered)}</p>
      </div>
      <div class="github-comments-controls">
        <a class="github-comments-new" href="${escapeHtml(issueUrl)}">${escapeHtml(text.newComment)}</a>
      </div>
    </div>`;
  }

  function sortIssues(issues) {
    return [...issues].sort((a, b) => {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }

  function totalCommentCount(issues) {
    return issues.reduce((count, issue) => {
      const replies = Array.isArray(issue.threadComments) ? issue.threadComments.length : 0;
      return count + 1 + replies;
    }, 0);
  }

  function replyCountLabel(count, lang) {
    const text = t(lang);
    if (lang === 'zh') return `${count}${text.replies}`;
    return count === 1 ? '1 reply' : `${count} ${text.replies}`;
  }

  const reactionTypes = [
    ['+1', '👍'], ['-1', '👎'], ['laugh', '😄'], ['hooray', '🎉'],
    ['confused', '😕'], ['heart', '❤️'], ['rocket', '🚀'], ['eyes', '👀'],
  ];

  function renderReactions(reactions, lang) {
    if (!reactions) return '';
    const badges = [];
    for (const [key, emoji] of reactionTypes) {
      const count = reactions[key];
      if (Number.isSafeInteger(count) && count > 0) {
        badges.push(`<span>${emoji} ${count}</span>`);
      }
    }
    if (!badges.length) return '';
    return `<div class="github-reactions" role="group" aria-label="${t(lang).reactions}">${badges.join('')}</div>`;
  }

  function renderReply(comment, lang) {
    const text = t(lang);
    const user = comment.user && comment.user.login ? comment.user.login : 'github-user';
    const avatarUrl = comment.user && comment.user.avatar_url ? comment.user.avatar_url : '';
    const userUrl = comment.user && comment.user.html_url ? comment.user.html_url : comment.html_url;
    return `<div class="github-reply">
      ${avatarUrl ? `<img class="github-reply-avatar" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(user)} avatar" loading="lazy">` : '<div class="github-reply-avatar" aria-hidden="true"></div>'}
      <div class="github-reply-main">
        <div class="github-reply-byline">
          <a class="github-reply-author" href="${escapeHtml(userUrl)}">${escapeHtml(user)}</a>
          <span>${escapeHtml(formatDate(comment.created_at, lang))}</span>
          <a href="${escapeHtml(comment.html_url)}">${escapeHtml(text.replyLink)}</a>
        </div>
        ${comment.body?.trim() ? renderCommentBody(comment, 'github-reply-body').outerHTML : ''}
        ${renderReactions(comment.reactions, lang)}
      </div>
    </div>`;
  }

  function renderReplies(issue, lang) {
    const text = t(lang);
    const replies = Array.isArray(issue.threadComments)
      ? [...issue.threadComments].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      : [];
    if (issue.threadCommentsError) {
      return `<div class="github-replies-error">${escapeHtml(text.repliesError)}</div>`;
    }
    if (!replies.length) return '';
    return `<div class="github-replies">
      ${replies.map((comment) => renderReply(comment, lang)).join('')}
    </div>`;
  }

  function renderIssue(issue, lang) {
    const text = t(lang);
    const user = issue.user && issue.user.login ? issue.user.login : 'github-user';
    const title = issue.title === `Comment: ${document.title}` ? '' : issue.title;
    const replies = Number(issue.comments) || 0;
    const avatarUrl = issue.user && issue.user.avatar_url ? issue.user.avatar_url : '';
    const userUrl = issue.user && issue.user.html_url ? issue.user.html_url : issue.html_url;
    return `<article class="github-comment">
      ${avatarUrl ? `<img class="github-comment-avatar" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(user)} avatar" loading="lazy">` : '<div class="github-comment-avatar" aria-hidden="true"></div>'}
      <div class="github-comment-main">
        <div class="github-comment-byline">
          <a class="github-comment-author" href="${escapeHtml(userUrl)}">${escapeHtml(user)}</a>
          <span>#${issue.number}</span>
          <span>${escapeHtml(formatDate(issue.created_at, lang))}</span>
        </div>
        ${title ? `<h3 class="github-comment-title"><a href="${escapeHtml(issue.html_url)}">${escapeHtml(title)}</a></h3>` : ''}
        ${issue.body?.trim() ? renderCommentBody(issue, 'github-comment-body').outerHTML : ''}
        ${renderReactions(issue.reactions, lang)}
        <div class="github-comment-actions">
          <a href="${escapeHtml(issue.html_url)}#new_comment_field">${escapeHtml(text.reply)}</a>
          <a href="${escapeHtml(issue.html_url)}">${escapeHtml(text.viewThread)}</a>
          ${replies ? `<span>${escapeHtml(replyCountLabel(replies, lang))}</span>` : ''}
        </div>
        ${renderReplies(issue, lang)}
      </div>
    </article>`;
  }

  function render(container, issues) {
    const lang = container.dataset.lang || document.documentElement.lang || 'en';
    const text = t(lang);
    const comments = issues.filter((issue) => !issue.pull_request);
    if (!comments.length) {
      container.innerHTML = `${headerHtml(container, lang, 0)}<p class="github-comments-empty">${escapeHtml(text.empty)}</p>`;
      return;
    }
    const sortedComments = sortIssues(comments);
    container.innerHTML = `${headerHtml(container, lang, totalCommentCount(comments))}
      <div class="github-comments-list">
        ${sortedComments.map((issue) => renderIssue(issue, lang)).join('')}
      </div>`;
  }

  const requests = new Map();
  function fetchJson(url) {
    return fetch(url, {
      headers: {
        Accept: 'application/vnd.github.full+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    }).then((response) => {
      if (!response.ok) throw new Error(`GitHub API ${response.status}`);
      return response.json();
    });
  }

  function issueCommentsUrl(issue) {
    const url = new URL(issue.comments_url);
    url.searchParams.set('per_page', '20');
    return url.toString();
  }

  function fetchIssueComments(issue) {
    if (!Number(issue.comments) || !issue.comments_url || issue.pull_request) {
      return Promise.resolve({ ...issue, threadComments: [] });
    }
    const url = issueCommentsUrl(issue);
    if (!issueCommentRequests.has(url)) {
      issueCommentRequests.set(url, fetchJson(url));
    }
    return issueCommentRequests.get(url)
      .then((comments) => ({
        ...issue,
        threadComments: Array.isArray(comments) ? comments : [],
      }))
      .catch(() => ({
        ...issue,
        threadComments: [],
        threadCommentsError: true,
      }));
  }

  function attachThreadComments(issues) {
    return Promise.all(issues.map((issue) => fetchIssueComments(issue)));
  }

  function load(container) {
    const repo = container.dataset.repo || 'Trinkle23897/learning-beyond-gradients';
    const lang = container.dataset.lang || document.documentElement.lang || 'en';
    const text = t(lang);
    container.innerHTML = `${headerHtml(container, lang, null)}<p class="github-comments-status">${escapeHtml(text.loading)}</p>`;
    if (!requests.has(repo)) {
      const url = `https://api.github.com/repos/${repo}/issues?state=all&sort=created&direction=desc&per_page=30`;
      requests.set(repo, fetchJson(url).then((issues) => {
        const parsedIssues = Array.isArray(issues) ? issues : [];
        return attachThreadComments(parsedIssues);
      }));
    }
    requests.get(repo)
      .then((issues) => {
        const parsedIssues = Array.isArray(issues) ? issues : [];
        render(container, parsedIssues);
      })
      .catch(() => {
        container.innerHTML = `${headerHtml(container, lang, null)}<p class="github-comments-status">${escapeHtml(text.error)}</p>`;
      });
  }

  containers.forEach(load);
})();
