# Java interview frequently asked questions and answers

[![pages-build-deployment](https://github.com/andrei-punko/java-interview-faq-n-answers/actions/workflows/pages/pages-build-deployment/badge.svg)](https://github.com/andrei-punko/java-interview-faq-n-answers/actions/workflows/pages/pages-build-deployment)

<a href="https://andrei-punko.github.io/java-interview-faq-n-answers"><img src="images/button_java-faq.png" alt="Java interview FAQ" height="48"/></a>

## Prerequisites

- JDK 21 (to build content-generator)

## Content generator and its preparation

[Generator](https://github.com/andrei-punko/github-pages-content-generator) to create a site
by content from text file using templates added as Git submodule to a current project

### Init and download Git submodule

```
git submodule init
git submodule update
```

### Build content generator

```
cd github-pages-content-generator
./mvnw clean install
```

### Update generator code and rebuild it

```
cd github-pages-content-generator
pull origin master
./mvnw clean install
```

## Instructions how to add content & deploy it to GitHub

- To change content - modify [content.txt](src/content.txt) 
- To change view template - modify [template.html](templates/template.html) 
- To generate new `index.html` by `content.txt` - run [generate.bat](generate.bat). It will delete and recreate `index.html` file

  Now you could use [index.html](index.html) locally or:
- Commit changes to the GH repository to deploy them into the Web.
  One minute after, when [GH workflow](https://github.com/andrei-punko/java-interview-faq-n-answers/actions) finished,
  updated site will be available by original [link](https://andrei-punko.github.io/java-interview-faq-n-answers)

Instead of generate & commit steps, you could use [generate-n-commit-n-push.bat](generate-n-commit-n-push.bat) script

## Validation (GitHub Actions)

Workflow [validate-content.yml](.github/workflows/validate-content.yml) runs on push, pull request, manual dispatch and weekly schedule:

- **Check links** - `node scripts/check-links.mjs src/content.txt` checks all URLs from `src/content.txt` (URLs inside code blocks and inline code are skipped). Dead links (404/410, 5xx and DNS/TLS/network errors) fail the build; connection timeouts (often geo-blocking: RU-hosted sites are unreachable from GitHub runners) and access-restricted responses (401/403/405/429/451, bot protection) are reported as warnings.
- **Check generated index.html** - builds the content generator from the submodule, regenerates `index.html` and fails if it differs from the committed file.

The link checker can be run locally with Node.js 20+:

```
node scripts/check-links.mjs src/content.txt
```

## Appendix. Coding interview materials

Check [this repo](https://github.com/andrei-punko/java-interview-coding) to get materials for preparation to Java coding interview
