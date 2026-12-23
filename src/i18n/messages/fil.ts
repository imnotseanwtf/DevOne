import type { en } from '@/i18n/messages/en';
import type { MessageShape } from '@/i18n/translate';

/** Filipino. Technical terms people use as-is at work (pipeline, branch, token) stay in English. */
export const fil: MessageShape<typeof en> = {
  common: {
    save: 'I-save',
    saved: 'Na-save',
    saving: 'Sine-save…',
    cancel: 'Kanselahin',
    remove: 'Alisin',
    delete: 'Burahin',
    rename: 'Palitan ang pangalan',
    close: 'Isara',
    add: 'Idagdag',
    open: 'Buksan',
    refresh: 'I-refresh',
    loading: 'Naglo-load…',
    never: 'Hindi pa',
    you: 'Ikaw',
    owner: 'May-ari',
    member: 'Miyembro',
    admin: 'Administrator',
    search: 'Hanapin',
    yes: 'Oo',
    no: 'Hindi',
    none: 'Wala',
    somethingWrong: 'May nagkaproblema. Subukan ulit.',
    ownersOnly: 'Ang mga may-ari lang ng proyekto ang puwedeng magbago nito.'
  },
  agents: {
    notSetUpTitle: 'Hindi pa naka-set up ang remote access',
    notSetUp:
      'Hindi pa maabot ng DevOne na ito ang mga computer. Kailangang itakda ng nagpapatakbo nito ang DEVONE_PASEO_WEB_URL (docs/agents.md). Para patakbuhin ang mga agent sa computer na ito, gamitin ang DevOne Desktop.',
    remoteAccess: 'Remote access',
    desktopDown: 'Hindi nag-start ang Agents. I-restart ang DevOne; nasa devone.log ang dahilan.',
    device: {
      title: 'Magdagdag ng device',
      intro: 'Kontrolin ang mga agent sa ibang computer. Dumadaan ito sa sarili mong relay.',
      link: 'Pairing link',
      linkHint:
        'Sa computer na iyon, buksan ang Paseo → Settings → Devices → Pair device, at kopyahin ang link.',
      linkInvalid: 'I-paste ang buong pairing link. Naglalaman ito ng “#offer=”.',
      password: 'Password',
      passwordHint: 'Kung may password lang ang Paseo ng computer na iyon.',
      add: 'Idagdag ang device',
      mine: 'Ipakita ang mga device ko',
      webDown:
        'Hindi sumasagot ang web page ng Paseo sa {url}. Magtanong sa nagpapatakbo ng DevOne na ito.'
    },
    newChat: 'Bagong chat',
    addProject: 'Magdagdag ng proyekto',
    schedules: 'Mga iskedyul',
    projectGrid: 'Proyekto sa DevOne',
    chatsLoading: 'Naglo-load ng mga chat…',
    chatsEmpty: 'Wala pang chat',
    chatsNotConnected: 'Hindi nakakonekta ang computer',
    chatsNoneInProject: 'Walang chat para sa proyektong ito',
    chatsShowAll: 'Ipakita ang lahat ng chat (+{count})',
    chatsShowProject: '{project} lang ang ipakita',
    chatsAttachHint:
      'Ipakita ang lahat ng chat, saka pindutin ang Ikabit sa isang folder para maidagdag dito ang mga chat nito.',
    attachFolder: 'Ikabit sa {project}',
    attachFolderShort: 'Ikabit',
    chatMenu: {
      open: 'Buksan ang chat',
      moveTo: 'Ilipat sa project',
      automatic: 'Ibalik sa sarili nitong project',
      noProjects: 'Wala pang project',
      archive: 'I-archive ang chat',
      archiveTitle: 'I-archive ang {title}?',
      archiveRunning:
        'Gumagana pa ang chat na ito, at hihinto ito kapag in-archive. Mananatili ito sa History, kung saan mo ito maibabalik.'
    },
    detachFolder: 'Tanggalin ang {folder} sa {project}',
    detachFolderShort: 'Tanggalin',
    remoteHint:
      'Kontrolin ang mga agent sa computer na ito mula sa DevOne sa web. Bubuksan nito ang pairing link at password.',
    chatsUnavailable: 'Hindi ma-lista ang mga chat',
    state: {
      needsInput: 'Kailangan ka',
      working: 'Gumagawa',
      done: 'Tapos'
    },
    settings: 'Mga setting ng agent',
    history: 'Kasaysayan ng chat',
    frameTitle: 'Paseo agents',
    checking: 'Hinahanap ang Paseo',
    usage: {
      title: 'Paggamit',
      details: 'Mga detalye ng paggamit ng {source}',
      signedOut: 'Naka-sign out. Mag-sign in ulit sa agent.',
      failed: 'Hindi ma-refresh ang paggamit',
      noAccount: 'Naka-sign in',
      noPercent: 'n/a',
      resets: 'Magre-reset {when}'
    },
    panel: {
      label: 'Mga page sa tabi ng chat',
      openBeside: 'Buksan ang {title} sa tabi ng chat',
      add: 'Magbukas ng page',
      openFull: 'Buksan nang buong page',
      hide: 'Itago ang panel',
      closeTab: 'Isara ang {title}',
      resize: 'Baguhin ang laki ng panel',
      loading: 'Naglo-load…'
    }
  },
  nav: {
    agents: 'Agents',
    dashboard: 'Dashboard',
    issues: 'Board',
    resources: 'Mga Resource',
    database: 'Database',
    api: 'API',
    git: 'Git',
    docs: 'Mga Dokumento',
    drawings: 'Mga Drawing',
    devops: 'DevOps',
    settings: 'Mga Setting',
    projects: 'Mga Proyekto',
    account: 'Aking account',
    admin: 'Admin',
    terminal: 'Terminal',
    erd: 'ERD',
    overview: 'Pangkalahatang-tanaw'
  },
  desktopUpdate: {
    ready: 'I-update',
    readyTitle: 'I-restart ang DevOne para i-install ang {version}',
    download: 'Kunin ang {version}',
    downloadTitle: 'Buksan ang download page ng DevOne {version}',
    downloading: 'Dina-download ang {version}… {percent}%',
    installing: 'Nag-a-update…',
    cancelled: 'Kinansela ang update. Pindutin ang Update para subukan ulit.',
    failed: 'Hindi natuloy ang update: {reason}'
  },
  userMenu: {
    signedInAs: 'Naka-sign in bilang @{username}',
    preferences: 'Mga kagustuhan',
    account: 'Aking account',
    router: 'Router',
    admin: 'Admin',
    signOut: 'Mag-sign out'
  },
  devops: {
    title: 'DevOps',
    description: 'Subaybayan ang mga deployment, serbisyo, log, at kalagayan ng mga environment.',
    tabs: {
      pipelines: 'Mga Pipeline',
      terminal: 'Terminal',
      containers: 'Mga Container'
    },
    databases: 'Mga Database',
    noDatabases: 'Walang nakakonektang database.',
    readOnly: 'Pagbasa lang',
    writesAllowed: 'Puwedeng magsulat',
    scanned: 'Na-scan {date}',
    neverScanned: 'Hindi pa na-scan',
    linkRepository: 'Mag-link ng repository para makita rito ang mga pipeline nito.',
    pullRequests: 'Mga pull request',
    mergeRequests: 'Mga merge request',
    recentRuns: 'Mga huling run',
    noOpen: 'Walang bukas na {kind}.',
    noRuns: 'Walang nahanap na pipeline run.',
    noMrPipelines: 'Wala pang pipeline na tumakbo para rito.',
    loadingPipelines: 'Nilo-load ang mga pipeline…',
    loadingJobs: 'Nilo-load ang mga job…',
    noJobs: 'Walang job.',
    showPipelines: 'Ipakita ang mga pipeline',
    hidePipelines: 'Itago ang mga pipeline',
    showJobs: 'Ipakita ang mga job',
    hideJobs: 'Itago ang mga job',
    logs: 'Mga log',
    production: 'production',
    hiddenBranches: 'Mga nakatagong branch: {count} ang hindi ipinapakita.',
    log: {
      stage: 'Stage: {stage}',
      truncated: 'Ipinapakita ang huling 1 MB ng log.',
      refreshing: 'Nagre-refresh bawat ilang segundo habang tumatakbo ang job.',
      loading: 'Nilo-load ang log…',
      publishedLater: 'Lalabas ang log kapag natapos ang job.',
      noLog: 'Walang log ang job na ito.',
      noOutput: 'Wala pang output.'
    },
    containers: {
      captureButton: 'I-capture ang traffic',
      captureTitle: 'I-capture ang traffic',
      captureIntro:
        'Nire-record ang mga request na tinatanggap ng container na ito at ang mga sagot nito, kasama ang body, sa loob ng ilang segundo.',
      captureWarnData:
        'Maaaring may personal na data ang mga body. Nakatago ang mga password, token at cookie sa header, form at JSON; ang iba ay ipinapakita nang buo.',
      captureWarnRun:
        'Magpapatakbo ito ng pansamantalang capture container ({image}) sa server, at ida-download ang image sa unang beses. Hindi ginagalaw o ni-re-restart ang container mo.',
      captureWarnKept:
        'Walang iniimbak. Nakasulat ang capture sa audit log. Plain HTTP lang sa pagitan ng proxy at ng container ang mababasa.',
      capturePort: 'Port',
      captureDuration: 'Haba',
      captureSeconds: '{count} segundo',
      captureReveal: 'Ipakita rin ang mga password, token at cookie',
      captureUnderstand: 'Naiintindihan kong nire-record nito ang live na traffic',
      captureStart: 'Simulan ang capture',
      captureStop: 'Ihinto',
      captureAgain: 'Mag-capture ulit',
      captureRunning: 'Nagca-capture… {seconds}s na lang',
      captureDone: 'Tapos na ang capture · {count} request',
      captureEmpty:
        'Walang request na na-capture. Dumarating ba ang traffic sa container na ito sa port na iyon?',
      captureHidden: 'Nakatago ang mga sikreto',
      captureShown: 'Ipinapakita ang mga sikreto',
      captureRequest: 'Request',
      captureResponse: 'Response',
      captureNoResponse: 'Walang response na na-capture',
      captureNoBody: 'Walang body',
      captureBinary: 'Binary na data, {size} byte',
      captureCutOff: 'Pinutol: ipinapakita ang unang 32,000 character ng {size} byte',
      captureWithheld:
        'Hindi ipinakita: masyadong mahaba para suriin kung may sikreto ({size} byte)',
      captureUndecoded: 'Hindi ma-decode ({size} byte)',
      captureOwners: 'Mga project owner lang ang puwedeng mag-capture ng traffic.',
      tabRequests: 'Mga Request',
      tabEvents: 'Mga Event',
      evCreate: 'Ginawa',
      evStart: 'Nagsimula',
      evRestart: 'Nag-restart',
      evStop: 'Huminto',
      evDie: 'Lumabas',
      evKill: 'Pinatay',
      evOom: 'Naubusan ng memory',
      evPause: 'Na-pause',
      evUnpause: 'Itinuloy',
      evRename: 'Pinalitan ng pangalan',
      evDestroy: 'Inalis',
      evExec: 'Nagpatakbo ng command',
      evExecDone: 'Natapos ang command',
      evHealth: 'Health check',
      eventsLoading: 'Binabasa ang nakaraang 24 oras…',
      eventsLive: 'Live · nakaraang 24 oras, tapos mga bagong event habang nangyayari',
      noEvents: 'Walang nangyari sa container na ito sa nakaraang 24 oras.',
      when: 'Kailan',
      event: 'Event',
      details: 'Detalye',
      requestsLoading: 'Binabasa ang log ng proxy…',
      requestsVia: 'Live · mga request sa {proxy}',
      requestsSearch: 'Maghanap ng path, client, method o status',
      allStatuses: 'Lahat',
      noRequests:
        'Wala pang request para sa container na ito. May {count} request na na-log ang proxy para sa ibang service.',
      noAccessLogTitle: 'Hindi nila-log ng {proxy} ang mga request',
      noAccessLogBody:
        'Naka-off bilang default ang access log ng Traefik. I-on ito sa configuration ng proxy at i-restart; lalabas dito ang mga request habang dumarating.',
      method: 'Method',
      path: 'Path',
      statusCode: 'Status',
      duration: 'Oras',
      client: 'Client',
      collecting: 'Kumukuha ng mga sample…',
      statsLoading: 'Hinihintay ang unang sample…',
      statsLive: 'Live · nag-a-update kada 3 segundo',
      showing: '{from}–{to} sa {total}',
      perPage: 'Bawat page',
      pageOf: 'Page {page} sa {count}',
      previousPage: 'Nakaraang page',
      nextPage: 'Susunod na page',
      searchPlaceholder: 'Maghanap ayon sa pangalan, image o ID',
      runningOnly: 'Tumatakbo lang',
      selected: '{count} ang napili',
      selectAll: 'Piliin lahat',
      actions: 'Mga aksyon',
      noMatch: 'Walang tumutugmang container.',
      deleteManyTitle: 'Burahin ang {count} container?',
      portsMore: '+{count} pa',
      local: 'Ang makinang ito',
      localHint: 'Mga container sa makinang pinagtatakbuhan ng DevOne (mga project owner lang).',
      servers: 'Mga server',
      noServers: 'Mag-save ng server sa Terminal tab para makita rito ang mga container nito.',
      loading: 'Nilo-load ang mga container…',
      empty: 'Walang container sa {source}.',
      count: '{running} tumatakbo · {total} lahat',
      name: 'Pangalan',
      image: 'Image',
      state: 'State',
      status: 'Status',
      ports: 'Mga port',
      logsLive: 'Live · nagsisimula sa huling {lines} linya',
      logsPaused: 'Naka-pause',
      logsEnded: 'Natapos ang stream',
      pause: 'I-pause',
      resume: 'Ituloy',
      clear: 'I-clear',
      liveList: 'Awtomatikong nag-a-update',
      selectSource: 'Pumili ng server para makita ang mga container nito.',
      back: 'Mga Container',
      id: 'ID',
      start: 'I-start',
      stop: 'I-stop',
      restart: 'I-restart',
      delete: 'Burahin',
      deleteTitle: 'Burahin ang {name}?',
      deleteDescription:
        'Aalisin ang container, kahit tumatakbo ito. Mawawala ang mga pagbabago sa filesystem nito. Mananatili ang mga volume.',
      tabLogs: 'Mga log',
      tabInspect: 'Inspect',
      tabMounts: 'Bind mounts',
      tabExec: 'Exec',
      tabStats: 'Stats',
      noLogs: 'Walang output.',
      loadingLogs: 'Nilo-load ang mga log…',
      overview: 'Overview',
      command: 'Command',
      workingDir: 'Working directory',
      user: 'User',
      restartPolicy: 'Restart policy',
      created: 'Ginawa',
      started: 'Sinimulan',
      finished: 'Natapos',
      exitCode: 'Exit code',
      health: 'Health',
      imageId: 'Image ID',
      environment: 'Environment',
      showValues: 'Ipakita ang mga value',
      hideValues: 'Itago ang mga value',
      labels: 'Mga label',
      networks: 'Mga network',
      none: 'Wala',
      mountType: 'Uri',
      mountSource: 'Source',
      mountDestination: 'Destination',
      readWrite: 'read-write',
      readOnly: 'read-only',
      noMounts: 'Walang mount ang container na ito.',
      host: 'Host',
      containerPort: 'Container',
      ip: 'IP address',
      gateway: 'Gateway',
      mac: 'MAC address',
      execStarting: 'Binubuksan ang shell…',
      execNotRunning: 'I-start ang container para magbukas ng shell.',
      reconnect: 'Kumonekta ulit',
      execLocalHint: 'Pareho pa rin ang laki ng terminal sa makinang ito mula nang buksan.',
      notRunningStats: 'Available lang ang stats habang tumatakbo ang container.',
      cpu: 'CPU',
      memory: 'Memory',
      networkIo: 'Network I/O',
      blockIo: 'Disk I/O',
      pids: 'Mga proseso',
      actionFailed: 'Hindi iyon gumana'
    },
    terminal: {
      tools: {
        latencyHint: 'Oras mula sa pagpindot ng key hanggang lumabas ito sa screen',
        suggestions: 'Mga suhestiyon',
        fromHistory: 'history',
        menuHint: 'Tab para tanggapin · ↑↓ para pumili · Esc para isara',
        helper: 'Command helper',
        helperSearch: 'Maghanap ng command (hal. logs, disk, port)',
        helperHint:
          'I-click para i-type sa prompt. Hindi ito tatakbo hangga’t hindi mo pinipindot ang Enter.',
        noMatches: 'Walang tumutugmang command.',
        risky: 'ingat',
        search: 'Hanapin',
        searchPlaceholder: 'Hanapin sa output',
        previous: 'Nakaraang tugma',
        next: 'Susunod na tugma',
        noMatch: 'Walang tugma',
        didYouMean: 'Ang ibig mo bang sabihin ay',
        insert: 'I-type',
        dismiss: 'Isara'
      },
      savedServers: 'Mga naka-save na server',
      savedHint:
        'Lagyan ng tsek ang “I-save ang mga credential na ito” para isang click na lang sa susunod.',
      newConnection: 'Bagong koneksyon',
      connectTitle: 'Kumonekta sa server',
      remove: 'Alisin ang {name}',
      removeTitle: 'Alisin ang {name}?',
      removeDescription:
        'Mabubura ang mga naka-save na credential. Mananatiling konektado ang mga bukas na terminal.',
      openTerminals: 'Mga bukas na terminal',
      closeTab: 'Isara ang {name}',
      hostKey: 'Host key',
      disabled: 'Naka-off ang terminal para sa proyektong ito.',
      ownersOnly: 'Ang mga may-ari lang ng proyekto ang puwedeng gumamit ng terminal dito.',
      allowedHosts: 'Ang mga host lang na ito ang pinapayagan: {hosts}',
      changeInSettings: 'Baguhin ito sa mga setting ng proyekto',
      form: {
        host: 'Host',
        hostPlaceholder: '203.0.113.10 o server.example.com',
        port: 'Port',
        username: 'Username',
        signInWith: 'Mag-sign in gamit ang',
        password: 'Password',
        privateKey: 'Private key',
        passphrase: 'Passphrase',
        passphraseHint: 'Kung may passphrase lang ang key.',
        save: 'I-save ang mga credential na ito',
        saveHint:
          'Naka-encrypt at ikaw lang ang makakakita. Sa susunod, isang click na lang para kumonekta.',
        name: 'Pangalan',
        nameHint: 'Kung walang ilalagay: user@host.',
        connect: 'Kumonekta'
      }
    }
  },
  projectSettings: {
    title: 'Mga Setting',
    description: 'I-configure ang proyektong ito: detalye, miyembro, repository at DevOps.',
    tabs: {
      general: 'Pangkalahatan',
      members: 'Mga Miyembro',
      repositories: 'Mga Repository',
      devops: 'DevOps',
      activity: 'Aktibidad'
    },
    general: {
      title: 'Detalye ng proyekto',
      name: 'Pangalan',
      description: 'Paglalarawan',
      prefix: 'Prefix ng task key',
      prefixHint:
        'Ganito ang itsura ng mga task key: {example}. Kapag binago, magbabago ang lahat ng key.',
      nameTooShort: 'Gumamit ng hindi bababa sa 2 character',
      prefixInvalid: 'Gumamit ng 2–10 letra o numero, nagsisimula sa letra',
      prefixTaken: 'May ibang proyektong gumagamit na ng prefix na ito',
      dangerTitle: 'Burahin ang proyektong ito',
      dangerDescription:
        'Mabubura ang board, mga dokumento, drawing, koneksyon sa database at mga setting. Hindi gagalawin ang mga naka-link na repository.',
      deleteButton: 'Burahin ang proyekto',
      deleteConfirmTitle: 'Burahin ang {name}?',
      deleteConfirmHint: 'I-type ang pangalan ng proyekto para kumpirmahin.',
      deleted: 'Nabura ang proyekto'
    },
    members: {
      title: 'Mga Miyembro',
      count: '{count} miyembro',
      addTitle: 'Magdagdag ng miyembro',
      addHint: 'Kailangang naka-sign in na sila sa DevOne kahit isang beses.',
      username: 'Username',
      role: 'Tungkulin',
      joined: 'Sumali {date}',
      removeTitle: 'Alisin si @{username}?',
      removeDescription: 'Mawawalan agad sila ng access sa proyektong ito.',
      leave: 'Umalis sa proyekto',
      leaveTitle: 'Umalis sa proyektong ito?',
      leaveDescription: 'Mawawalan ka ng access hanggang idagdag ka ulit ng may-ari.',
      added: 'Naidagdag si @{username}'
    },
    repositories: {
      title: 'Mga naka-link na repository',
      none: 'Wala pang naka-link na repository.',
      linkMore: 'Mag-link ng repository sa Git page',
      defaultBranch: 'Default na branch: {branch}',
      productionBranch: 'Production branch',
      productionHint: 'Mamarkahan ng “production” sa DevOps ang mga pipeline sa branch na ito.',
      notSet: 'Hindi naka-set',
      unlink: 'I-unlink',
      unlinkTitle: 'I-unlink ang {name}?',
      unlinkDescription:
        'Mananatili ang repository sa {provider}; aalis lang ito sa proyektong ito.'
    },
    devops: {
      terminalTitle: 'SSH terminal',
      access: 'Sino ang puwedeng gumamit ng terminal',
      accessMembers: 'Lahat ng miyembro',
      accessOwners: 'Mga may-ari lang',
      accessDisabled: 'Naka-off',
      allowedHosts: 'Mga pinapayagang host',
      allowedHostsHint:
        'Isang pattern bawat linya, hal. *.internal o 10.0.*. Iwanang blangko para payagan ang kahit anong host.',
      pipelinesTitle: 'Mga Pipeline',
      hiddenBranches: 'Mga nakatagong branch',
      hiddenBranchesHint:
        'Isang pattern bawat linya, hal. dependabot/*. Itatago sa listahan ng mga pipeline.',
      saved: 'Na-save ang mga setting ng DevOps'
    },
    activity: {
      title: 'Aktibidad',
      description: 'Mga pagbabago sa proyektong ito at mga koneksyon sa terminal, pinakabago muna.',
      empty: 'Wala pang nangyayari.'
    }
  },
  auth: {
    clerk: {
      continue: 'Magpatuloy gamit ang Clerk',
      register: 'Gumawa ng account',
      legacy: 'May account na? Mag-sign in nang isang beses para i-link ito',
      existing: 'Gumagamit na ako ng DevOne',
      unknown: 'Walang naka-link na DevOne account sa Clerk account na ito.',
      cancelled: 'Kinansela ang pag-sign in gamit ang Clerk.',
      expired: 'Nag-expire na ang link sa pag-sign in gamit ang Clerk. Magsimula ulit.',
      disabled: 'Hindi pinagana ang DevOne account na ito.',
      organization:
        'Hindi natutugunan ng iyong account ang mga kinakailangang Git organization ng server na ito.',
      email: 'Hindi pinapayagang mag-sign in ang email na ito sa server na ito.',
      registrationDisabled: 'Hindi pinapayagan ang paggawa ng account sa server na ito.',
      rateLimit: 'Napakaraming pagtatangkang mag-sign in. Subukan ulit pagkalipas ng 15 minuto.',
      unavailable: 'Hindi nakumpleto ang pag-sign in gamit ang Clerk. Subukan ulit.',
      conflict: 'Naka-link na sa ibang account ang Clerk o DevOne account na ito.'
    },
    desktop: {
      open: 'Buksan ang Desktop',
      title: 'Buksan ang DevOne Desktop?',
      hint: 'Magsa-sign in ang Desktop sa account na ito.'
    }
  },
  account: {
    title: 'Aking account',
    description:
      'Ang iyong profile, mga nakakonektang account, naka-save na server, session at kagustuhan.',
    simple: {
      general: 'Pangkalahatan',
      account: 'Account',
      project: 'Proyekto',
      agents: 'Mga agent',
      router: 'AI router',
      git: 'GitHub at GitLab',
      devices: 'Mga naka-sign in na device',
      manage: 'Ayusin',
      open: 'Buksan',
      fromWeb: 'Kontrolin ang computer na ito mula sa web'
    },
    /** Paseo's settings pages, as listed under Agents in Settings. */
    agentPages: {
      general: 'Pangkalahatan',
      appearance: 'Itsura',
      chat: 'Chat',
      shortcuts: 'Mga shortcut',
      notifications: 'Mga notification',
      providers: 'Mga provider',
      'agent-profiles': 'Mga profile ng agent',
      tools: 'Mga tool at prompt',
      projects: 'Mga proyekto',
      workspaces: 'Mga workspace',
      terminals: 'Mga terminal',
      voice: 'Boses',
      usage: 'Paggamit',
      plugins: 'Mga plugin',
      devices: 'Mga device',
      daemon: 'Daemon',
      about: 'Tungkol'
    },
    tabs: {
      profile: 'Profile',
      connections: 'Mga nakakonektang account',
      ssh: 'Mga naka-save na server',
      sessions: 'Mga session',
      ai: 'Mga AI key',
      preferences: 'Mga kagustuhan'
    },
    clerk: {
      title: 'Pag-sign in gamit ang Clerk',
      link: 'I-link ang Clerk account',
      description: 'I-link ang Clerk para mag-sign in sa kasalukuyan mong DevOne account.',
      linked: 'Naka-link na ang Clerk sa DevOne account na ito.'
    },
    profile: {
      signedInWith: 'Naka-sign in gamit ang {provider}',
      role: 'Tungkulin',
      memberSince: 'Miyembro mula',
      lastSignIn: 'Huling pag-sign in',
      projects: 'Mga proyekto',
      clerkSnapshot: 'Na-save ang iyong DevOne profile noong na-set up ang account mo.',
      fromProvider:
        'Galing sa {provider} ang iyong pangalan at larawan, at naa-update tuwing nagsa-sign in ka.'
    },
    connections: {
      description:
        'Mga GitHub at GitLab account na ginagamit ng DevOne para basahin ang mga repository, branch at pipeline.',
      empty:
        'Walang nakakonektang Git account. Mag-paste ng token para mag-link ng repository at tingnan ang mga pipeline.',
      noToken: 'Walang token',
      pasteToken: 'I-paste ang token',
      pasteTitle: 'Mag-paste ng token para sa {host}',
      removeToken: 'Alisin ang token',
      removeTokenTitle: 'Alisin ang token na ito?',
      removeTokenDescription:
        'Mananatiling naka-link ang mga repository. Hihinto ang Git at mga pipeline para sa lahat ng gumagamit ng koneksyong ito hanggang mag-paste ka ng bagong token.',
      deleteConnection: 'Burahin ang koneksyon',
      signInAccount: 'Account sa pag-sign in',
      oauth: 'Naka-sign in gamit ang OAuth',
      token: 'Personal access token',
      expires: 'Kusang nire-renew',
      repositories: '{count} naka-link na repository',
      replaceToken: 'Palitan ang token',
      replaceTitle: 'Palitan ang token para sa {host}',
      replaceHint: 'Dapat sa parehong account ang bagong token.',
      add: 'Magkonekta ng ibang account',
      addTitle: 'Magkonekta ng GitHub o GitLab account',
      provider: 'Provider',
      gitlabUrl: 'GitLab URL',
      accessToken: 'Access token',
      generateGithub: 'Gumawa ng token sa GitHub',
      tokenHint: 'GitHub: mga scope na repo at read:org. GitLab: mga scope na api at read_user.',
      connected: 'Nakakonekta si @{username}',
      replaced: 'Napalitan ang token',
      removeTitle: 'Alisin ang koneksyong ito?',
      removeDescription:
        'Maa-unlink sa lahat ng proyekto ang {count} naka-link na repository nito. Puwede mo itong ikonekta ulit mamaya.',
      cannotRemove: 'Ito ang account na ginagamit mo sa pag-sign in'
    },
    ssh: {
      description: 'Mga server na na-save mo sa DevOps terminal, sa lahat ng proyekto.',
      empty: 'Wala kang naka-save na server. Mag-save kapag kumokonekta mula sa DevOps → Terminal.',
      project: 'Proyekto',
      server: 'Server',
      auth: 'Pag-sign in',
      lastConnected: 'Huling kumonekta',
      hostKey: 'Host key',
      notPinned: 'Ipi-pin sa susunod na koneksyon',
      resetKey: 'I-reset ang host key',
      resetKeyTitle: 'I-reset ang host key ng {name}?',
      resetKeyDescription:
        'Gawin lang ito kung alam mong na-rebuild ang server. Pagkakatiwalaan ng susunod na koneksyon ang kahit anong key na ipakita ng server.',
      renamed: 'Napalitan ang pangalan',
      keyReset: 'Na-reset ang host key'
    },
    sessions: {
      description: 'Kung saan ka naka-sign in. Mag-sign out sa mga hindi mo na ginagamit.',
      thisDevice: 'Device na ito',
      signedIn: 'Nag-sign in {date}',
      expires: 'Mag-e-expire {date}',
      unknownAddress: 'Hindi naitala ang address',
      signOut: 'Mag-sign out',
      signOutOthers: 'Mag-sign out sa lahat ng iba pa',
      signedOutOthers: 'Na-sign out ang {count} ibang session'
    },
    preferences: {
      language: 'Wika',
      languageHint: 'Ginagamit sa mga menu at page sa buong DevOne.',
      theme: 'Tema',
      themeHint: 'Light o dark mode, at ang kulay ng tema. Naka-save sa browser na ito.',
      font: 'Font ng code',
      fontHint:
        'Para sa code sa mga pahina ng DevOne. Ang font ng chat ay nasa Agent settings → Appearance.',
      fontDefault: 'Font ng tema',
      terminalFontSize: 'Laki ng font sa terminal',
      startPage: 'Panimulang page',
      startPageHint: 'Kung saan bubukas ang DevOne pagka-sign in mo.',
      startAgents: 'Agents',
      startProjects: 'Mga Proyekto',
      startDashboard: 'Dashboard',
      saved: 'Na-save ang mga kagustuhan'
    }
  },
  admin: {
    title: 'Admin',
    description: 'Mga tao, patakaran sa pag-sign in at audit log ng DevOne na ito.',
    tabs: {
      users: 'Mga user',
      ai: 'AI router',
      policy: 'Patakaran sa pag-sign in',
      audit: 'Audit log'
    },
    users: {
      count: '{count} tao',
      user: 'User',
      provider: 'Provider',
      role: 'Tungkulin',
      projects: 'Mga proyekto',
      lastSignIn: 'Huling pag-sign in',
      status: 'Katayuan',
      active: 'Aktibo',
      disabled: 'Naka-disable',
      disable: 'I-disable',
      enable: 'I-enable',
      disableTitle: 'I-disable si @{username}?',
      disableDescription:
        'Masa-sign out sila kahit saan at hindi makakapag-sign in hanggang i-enable ulit. Mananatili ang kanilang trabaho.',
      roleAdmin: 'Administrator',
      roleMember: 'Miyembro'
    },
    policy: {
      description:
        'Itinatakda gamit ang mga environment variable sa server (tingnan ang docs/deployment.md). I-restart ang DevOne pagkatapos baguhin.',
      providers: 'Mga provider sa pag-sign in',
      registration: 'Puwedeng mag-register ang mga bagong tao',
      bootstrap: 'Magiging administrator ang unang mag-sign in',
      emails: 'Mga pinapayagang email',
      githubOrgs: 'Mga pinapayagang GitHub organization',
      gitlabGroups: 'Mga pinapayagang GitLab group',
      trustProxy: 'Pagkatiwalaan ang X-Forwarded-For',
      anyone: 'Kahit sinong may account'
    },
    audit: {
      description: 'Lahat ng naitala sa DevOne, pinakabago muna (huling 200).',
      when: 'Kailan',
      who: 'Sino',
      what: 'Ano',
      project: 'Proyekto',
      empty: 'Wala pang naitala.'
    }
  },
  audit: {
    project_update: 'binago ang detalye ng proyekto',
    project_delete: 'binura ang proyekto',
    project_devops_update: 'binago ang mga setting ng DevOps',
    project_member_add: 'nagdagdag ng miyembro',
    project_member_role: 'binago ang tungkulin ng miyembro',
    project_member_remove: 'nag-alis ng miyembro',
    project_member_leave: 'umalis sa proyekto',
    project_repository_unlink: 'nag-unlink ng repository',
    project_repository_production: 'nag-set ng production branch',
    terminal_connect: 'nagbukas ng terminal',
    terminal_host_save: 'nag-save ng server',
    terminal_host_delete: 'nag-alis ng naka-save na server',
    container_shell: 'nagbukas ng shell sa container',
    container_start: 'nag-start ng container',
    container_stop: 'nag-stop ng container',
    container_restart: 'nag-restart ng container',
    container_remove: 'nag-alis ng container',
    terminal_host_reset_key: 'nag-reset ng host key ng server',
    account_connection_add: 'nagkonekta ng account',
    account_connection_token: 'pinalitan ang token ng account',
    account_connection_remove: 'nag-alis ng nakakonektang account',
    account_session_revoke: 'nag-sign out ng session',
    account_session_revoke_others: 'nag-sign out sa ibang session',
    admin_user_role: 'binago ang tungkulin ng user',
    admin_user_disable: 'nag-disable ng user',
    admin_user_enable: 'nag-enable ng user',
    admin_ai_provider_add: 'nagdagdag ng AI provider',
    admin_ai_provider_update: 'nagbago ng AI provider',
    admin_ai_provider_delete: 'nag-alis ng AI provider',
    admin_ai_combo_add: 'nagdagdag ng AI combo',
    admin_ai_combo_update: 'nagbago ng AI combo',
    admin_ai_combo_delete: 'nag-alis ng AI combo',
    admin_ai_account_save: 'nag-save ng AI account',
    admin_ai_account_update: 'nagbago ng AI account',
    admin_ai_account_delete: 'nag-alis ng AI account',
    admin_ai_account_connect: 'nagkonekta ng AI OAuth account',
    admin_ai_settings_update: 'nagbago ng mga setting ng AI router',
    account_ai_key_create: 'gumawa ng AI key',
    account_ai_key_delete: 'nagbura ng AI key'
  },
  aiRouter: {
    workspace: {
      title: 'Router',
      backToProjects: 'Bumalik sa mga proyekto',
      description:
        'Ikonekta ang iyong mga AI account at gamitin ang iisang endpoint para sa bawat tool.',
      tabs: {
        providers: 'Mga provider',
        endpoint: 'Endpoint at mga key',
        combos: 'Mga combo',
        usage: 'Paggamit',
        settings: 'Mga setting'
      },
      providerHint: 'Pumili ng provider para pamahalaan ang mga account, credential at model nito.',
      customProviders: 'Mga custom provider (OpenAI / Anthropic compatible)',
      freeProviders: 'Mga free tier provider',
      noKeyNeeded: 'Hindi kailangan ng API key',
      oauthProviders: 'Mga OAuth provider',
      apiProviders: 'Mga API key provider',
      localProviders: 'Mga lokal na provider',
      addAnthropic: 'Magdagdag ng Anthropic compatible',
      addOpenai: 'Magdagdag ng OpenAI compatible',
      emptyCustom:
        'Wala pang custom provider — magdagdag ng OpenAI o Anthropic compatible na endpoint.',
      search: 'Maghanap ng provider…',
      filter: 'Salain ang mga provider',
      all: 'Lahat',
      connected: 'Nakakonekta',
      available: 'Magagamit',
      accountCount: '{total} account · {available} magagamit',
      noConnections: 'Walang koneksyon',
      noResults: 'Walang provider na tugma sa iyong paghahanap.',
      backProviders: 'Lahat ng provider',
      providerMissing: 'Wala na ang provider na ito.',
      apiEndpoint: 'API endpoint',
      endpointHint:
        'Gamitin ang base URL na ito sa iyong mga tool. Kailangan ng personal na API key sa mga panlabas na request.',
      personalKeys: 'Mga API key',
      protocol: 'Format ng API',
      example: 'Halimbawang request',
      copyModel: 'Kopyahin ang model ID',
      modelsHint:
        'Gamitin ang auto para sa fallback, pangalan ng combo, o provider/model para sa isang provider.'
    },
    intro:
      'Iisang OpenAI-compatible na endpoint para sa lahat ng model na naka-set up dito. Napupunta ang request sa unang provider na sumagot; kapag rate-limited, ubos ang quota o down ang isa, ipapasa ito sa susunod.',
    endpoint: 'Endpoint',
    providers: {
      title: 'Mga provider',
      description:
        'Mga API na magagamit ng router sa Chat, Messages o Responses na format. Naka-encrypt ang mga credential at hindi na ipapakita ulit.',
      empty: 'Wala pang provider. Magdagdag ng isa para magsimulang mag-route ng mga request.',
      add: 'Magdagdag ng provider',
      addTitle: 'Magdagdag ng provider',
      editTitle: 'I-edit ang {name}',
      preset: 'Simulan mula sa',
      name: 'Pangalan',
      nameHint:
        'Puwedeng humingi ang mga client ng "{name}/model" para itong provider lang ang gamitin.',
      baseUrl: 'Base URL',
      apiKey: 'API key',
      apiKeyKeep: 'Iwanang blangko para panatilihin ang naka-save na key.',
      clearKey: 'Alisin ang naka-save na key',
      models: 'Mga model',
      modelsHint:
        'Isa bawat linya, ayon sa pangalan sa provider. Ang una ang ginagamit para sa "auto".',
      fetchModels: 'Kunin ang mga model',
      refreshModels: 'I-refresh ang mga model',
      modelsRefreshed: 'Na-refresh ang mga model',
      fetched: '{count} model ang nakita',
      priority: 'Priyoridad',
      priorityHint:
        'Kapag maraming provider ang may parehong model, mauunang subukan ang mas mababang numero.',
      enabled: 'Naka-enable',
      off: 'Naka-off',
      noKey: 'Walang API key',
      modelCount: '{count} model',
      resting: 'Nagpapahinga hanggang {time}',
      lastError: 'Huling error',
      tryNow: 'Subukan ulit ngayon',
      removeTitle: 'Alisin ang {name}?',
      removeDescription: 'Aalisin din ito sa bawat combo na gumagamit nito.',
      saved: 'Na-save ang provider',
      removed: 'Naalis ang provider'
    },
    gateway: {
      providerType: 'Uri ng provider',
      custom: 'Pasadya',
      alias: 'Alias',
      aliasHint: 'Opsyonal na maikling pangalan para sa mga request gaya ng alias/model.',
      format: 'Format ng upstream',
      chat: 'OpenAI Chat Completions',
      messages: 'Anthropic Messages',
      responses: 'OpenAI Responses',
      authType: 'Pagpapatunay',
      accessToken: 'Access token',
      noAuth: 'Walang pagpapatunay',
      invalid: 'Suriin ang mga kinakailangang field.'
    },
    oauth: {
      signIn: 'Mag-sign in sa {name}',
      completionHint: 'Tapusin ang pag-sign in nang ligtas, saka bumalik sa mga provider.',
      deviceHint:
        'Buksan ang sign-in at ilagay ang minsanang code sa ibaba. Awtomatikong matatapos dito ang koneksyon.',
      codeHint:
        'Buksan ang sign-in, aprubahan ang access, saka i-paste ang authorization code na ipinakita ni Claude.',
      openSignIn: 'Buksan ang sign-in',
      authorizationCode: 'Authorization code',
      pasteHint: 'I-paste ang buong code (kasama ang #state) o ang buong callback URL.',
      enterCode: 'Ilagay ang authorization code',
      finish: 'Tapusin ang koneksyon',
      waiting: 'Hinihintay ang iyong pag-apruba sa sign-in…',
      deviceSettingsHint:
        'Kung hihilingin, i-enable ang device code authorization sa ChatGPT security settings. Aprubahan lamang ang code na sinimulan mo rito.',
      connect: 'Ikonekta ang OAuth account',
      saveConnect: 'I-save at ikonekta',
      saveFirst: 'I-save ang provider, saka ikonekta ang account gamit ang OAuth.',
      notConfigured:
        'Hindi available ang OAuth para sa provider na ito. Hilinging i-enable ito sa administrator.',
      failed: 'Hindi naikonekta ang account. Suriin ang setup ng provider at subukan ulit.',
      connected: 'Nakonekta ang OAuth account.',
      managed:
        'Awtomatikong pinapamahalaan ang OAuth credential. Kumonekta ulit para palitan ang mga ito.'
    },
    test: {
      assistant: 'Assistant ng koneksyon',
      ready: 'Handa',
      readyConnected: 'Nakakonekta',
      thinking: 'Nag-iisip…',
      failed: 'Nabigo',
      latest: 'Pumunta sa pinakabagong mensahe',
      usageHint: 'Ginagamit ng mga mensahe ang account na ito at kasama sa paggamit ng provider.',
      button: 'Subukan ang koneksyon',
      account: 'Subukan ang koneksyon {name}',
      title: 'Subukan ang {name}',
      description:
        'Makipag-chat gamit ang account na ito sa {provider}. Ginagamit ng mga request ang napiling account at kasama sa paggamit ng provider.',
      conversation: 'Usapan sa pagsubok',
      you: 'Ikaw',
      empty: 'Magsagawa ng mabilis na pagsubok o magpadala ng mensahe para suriin ang account.',
      model: 'Model',
      message: 'Mensahe',
      searchModels: 'Maghanap ng model…',
      searchModelsLabel: 'Maghanap ng model',
      loadingModels: 'Kinukuha ang mga model…',
      modelsError: 'Hindi makuha ang mga model.',
      noResults: 'Walang nakitang model.',
      retry: 'Subukan muli',
      copy: 'Kopyahin ang sagot',
      copied: 'Nakopya ang sagot',
      copyError: 'Hindi makopya ang sagot.',
      regenerate: 'Bumuo muli',
      stop: 'Ihinto ang sagot',
      stopped: 'Itinigil ang sagot',
      composerHint: 'Enter para ipadala · Shift + Enter para sa bagong linya',
      placeholder: 'Magpadala ng mensahe para sa pagsubok…',
      chooseModel: 'Pumili ng model.',
      enterMessage: 'Maglagay ng mensahe.',
      quick: 'Mabilis na pagsubok',
      probe: 'Sumagot gamit lamang ang OK.',
      send: 'Ipadala',
      clear: 'Burahin ang chat',
      connected: 'Nakakonekta · {model} · {time}s',
      noText: 'Matagumpay na tumugon ang model nang walang text na sagot.',
      truncated: 'Pinaikli ang sagot sa 8000 character para sa pagsubok na ito.',
      noModels:
        'Magdagdag ng mga model sa provider at payagan ang kahit isa para sa account bago subukan.',
      unavailable:
        'I-enable ang provider at account, o alisin ang cooldown ng account bago subukan.'
    },
    connections: {
      title: 'Mga account ng provider',
      addConnection: 'Magdagdag ng koneksyon',
      chooseProvider: 'Pumili ng provider',
      chooseHint:
        'Bubuksan ng OAuth provider ang pahina para mag-sign in. Credential ang ginagamit ng ibang provider.',
      description:
        'Magdagdag ng maraming account sa bawat provider. May sariling priyoridad, access sa model at cooldown ang bawat account. Naka-encrypt ang mga credential at hindi ipinapakita.',
      noProviders: 'Magdagdag muna ng provider bago magkonekta ng account.',
      empty: 'Wala pang nakakonektang account.',
      add: 'Magdagdag ng account',
      edit: 'I-edit ang {name}',
      remove: 'Alisin ang {name}?',
      removeHint:
        'Hindi na magsisilbi ng request ang account na ito. Magagamit pa rin ang ibang account.',
      forProvider:
        'Account para sa {name}. Iwanang blangko ang credential para panatilihin ang naka-save.',
      active: 'Aktibo',
      activeName: 'I-enable ang account na {name}',
      expired: 'Nag-expire',
      noCredential: 'Walang credential',
      allowedModels: 'Mga pinapayagang model',
      modelsHint:
        'Isang model ID bawat linya. Iwanang blangko para payagan ang lahat ng model ng provider.',
      allModels: 'Pinapayagan ang lahat ng model ng provider',
      allowedList: 'Pinapayagan: {models}',
      cooldown: 'Nagpapahinga hanggang {time}',
      expires: 'Mag-e-expire sa {time}',
      priorityHint: 'Mauunang subukan ang mas mababang numero sa mga account ng provider na ito.',
      secretHint: 'Ilagay ang API key o access token ng account na ito.',
      saved: 'Na-save ang account'
    },
    settings: {
      title: 'Mga setting ng router',
      description:
        'Piliin ang default na model at kontrolin ang malalaking resulta ng tool bago ipadala sa provider.',
      defaultModel: 'Default na model',
      defaultHint:
        'Fallback kapag walang provider para sa hiniling na model. Ilagay ang auto, combo o provider/model; iwanang blangko para tanggihan ang di-kilalang pangalan.',
      compress: 'Paikliin ang output ng tool',
      compressHint:
        'Paikliin ang malalaking text ng resulta ng tool habang pinapanatili ang tool ID at estruktura ng request.',
      limit: 'Pinakamaraming character sa output ng tool',
      limitHint: 'Paikliin ang text na lampas dito kapag naka-enable ang compression.',
      saved: 'Na-save ang mga setting ng router'
    },
    presets: {
      opencodeFree:
        'Mga libreng OpenCode Chat model. Hindi kailangan ng provider key; OpenCode ang nagtatakda ng availability at mga limitasyon.',
      opencodeZen:
        'Gumamit ng key mula sa OpenCode Zen account mo. Kunin ang mga model o ilagay nang mano-mano.',
      openrouter:
        'Gumamit ng key mula sa OpenRouter account mo. Kunin ang mga model o ilagay nang mano-mano.',
      groq: 'Gumamit ng key mula sa Groq account mo. Kunin ang mga model o ilagay nang mano-mano.',
      gemini: 'Gumamit ng key mula sa Google AI Studio at OpenAI-compatible na endpoint.',
      cerebras:
        'Gumamit ng key mula sa Cerebras account mo. Kunin ang mga model o ilagay nang mano-mano.',
      mistral:
        'Gumamit ng key mula sa Mistral account mo. Kunin ang mga model o ilagay nang mano-mano.',
      deepseek:
        'Gumamit ng key mula sa DeepSeek account mo. Kunin ang mga model o ilagay nang mano-mano.',
      ollama: 'Gamitin ang address ng lokal na model server na naaabot ng DevOne server.',
      custom: 'Mag-set up ng API na sumusuporta sa isa sa mga available na format ng upstream.',
      openai: 'Gumamit ng OpenAI API key. Kunin ang mga model o ilagay nang mano-mano.',
      anthropic: 'Gumamit ng Anthropic API key at Messages na format.',
      oauth:
        'Kumonekta gamit ang OAuth application na pinagana ng administrator. Ilagay nang mano-mano ang mga model kung walang discovery.'
    },
    combos: {
      title: 'Mga combo',
      description:
        'Pangalan ng model na kumakatawan sa listahan ng mga model, sinusubukan nang sunod-sunod hanggang may sumagot. Ilagay muna ang mga libreng model at sa huli ang may bayad para makatipid.',
      empty: 'Wala pang combo.',
      add: 'Magdagdag ng combo',
      addTitle: 'Magdagdag ng combo',
      editTitle: 'I-edit ang {name}',
      name: 'Pangalan',
      nameHint: 'Ang hihingin ng mga client bilang model, hal. "free-stack".',
      steps: 'Mga model, ayon sa pagkakasunod ng pagsubok',
      addStep: 'Magdagdag ng model',
      provider: 'Provider',
      model: 'Model',
      moveUp: 'Iakyat',
      moveDown: 'Ibaba',
      removeStep: 'Alisin ang model na ito',
      noProviders: 'Magdagdag muna ng provider.',
      removeTitle: 'Alisin ang combo na {name}?',
      removeDescription: 'Magkaka-error ang mga client na humihingi nito hanggang maidagdag ulit.',
      saved: 'Na-save ang combo',
      removed: 'Naalis ang combo'
    },
    usage: {
      title: 'Paggamit',
      description: 'Mga request sa nakaraang 24 na oras, at ang pinakabagong 50.',
      empty: 'Wala pang request.',
      provider: 'Provider',
      requests: 'Mga request',
      failures: 'Pumalya',
      tokens: 'Mga token papasok / palabas',
      latency: 'Karaniwang tagal',
      when: 'Kailan',
      who: 'Sino',
      model: 'Model',
      tries: 'Mga subok',
      status: 'Katayuan',
      savedChars: 'Mga natipid na character',
      noProvider: 'Walang sumagot'
    },
    keys: {
      description:
        'Mga personal na key para magamit ang AI router mula sa OpenCode, Cursor, mga script at iba pang tool. Hindi na kailangan ng key sa loob mismo ng DevOne.',
      empty: 'Wala ka pang AI key.',
      create: 'Gumawa ng key',
      createTitle: 'Gumawa ng AI key',
      name: 'Pangalan',
      namePlaceholder: 'hal. OpenCode sa laptop',
      created: 'Kopyahin na ang key mo. Hindi na ito ipapakita ulit.',
      copy: 'Kopyahin',
      copied: 'Nakopya',
      done: 'Tapos na',
      lastUsed: 'Huling ginamit',
      createdOn: 'Ginawa noong {date}',
      deleteTitle: 'Burahin ang key na {name}?',
      deleteDescription: 'Titigil gumana ang mga tool na gumagamit nito.',
      deleted: 'Nabura ang key',
      setup: 'Mag-set up ng tool',
      setupHint:
        'Gagana ang kahit anong tool na tumatanggap ng OpenAI-compatible na base URL. Humingi ng "auto" o ng isang combo bilang model para sa awtomatikong fallback.',
      models: 'Mga model na puwede mong hingin',
      noModels: 'Wala pang AI provider na na-set up ng administrator.',
      disabledInDemo: 'Naka-off ang AI router sa pampublikong demo.'
    }
  },
  demo: {
    account: {
      badge: 'Demo account',
      note: 'Pansamantalang account para sa demo ng DevOne. Mabubura ito at ang lahat ng laman nito pagkalipas ng 24 oras.'
    },
    terminal: {
      hint: 'Mga sample na server para sa demo. Nagbubukas sila ng simulated na terminal: walang kumokonekta kahit saan.',
      simulated: 'Simulated',
      disconnect: 'Idiskonekta',
      pick: 'Pumili ng server para magbukas ng terminal.'
    },
    banner:
      'Nasa demo ka ng DevOne. Mabubura ang sample project mo sa loob ng {hours} oras, at naka-off ang lahat ng kumokonekta sa ibang machine.',
    selfHost: 'I-self-host ang DevOne',
    title: 'Subukan ang DevOne',
    body: 'Magkaroon ng sariling sample project na masusubukan sa loob ng 24 oras. Walang sign-up, walang ii-install.',
    start: 'Simulan ang demo',
    note: 'Pampublikong demo ito, kaya naka-off ang pag-sign in gamit ang GitHub o GitLab.',
    home: 'Bumalik sa home page',
    homePage: 'Home page'
  },
  landing: {
    nav: {
      features: 'Mga feature',
      agents: 'Mga agent',
      security: 'Seguridad',
      download: 'I-download',
      selfHost: 'Self-host',
      signIn: 'Mag-sign in',
      github: 'DevOne sa GitHub'
    },
    hero: {
      eyebrow: 'Self-hosted na workspace para sa developer',
      title: 'Lahat ng tool.',
      titleAccent: 'Iisang lugar.',
      body: 'Board, Git, database, API client, docs, pipeline at coding agent sa iisang project, kaya laging isang click lang ang konteksto.',
      primary: 'Magsimula',
      openWorkspace: 'Buksan ang workspace mo',
      tryDemo: 'Subukan ang demo',
      secondary: 'I-self-host'
    },
    demo: {
      label: 'Demo ng DevOne',
      play: 'I-play ang demo',
      pause: 'I-pause ang demo',
      scenes: {
        board: {
          project: 'Web platform',
          todo: 'Gagawin',
          inProgress: 'Ginagawa',
          done: 'Tapos na',
          urgent: 'apurahan',
          high: 'mataas',
          medium: 'katamtaman',
          low: 'mababa',
          streamLogs: 'I-stream ang job logs sa terminal',
          rateLimit: 'Limitahan ang token sign-in',
          exportSvg: 'I-export ang drawings bilang SVG',
          pinHostKeys: 'I-pin ang SSH host keys sa unang connect',
          calendarView: 'Calendar view para sa board'
        },
        git: {
          ahead: '3 nauuna sa main',
          mergeRequest: 'Merge request !42',
          you: 'ikaw',
          now: 'ngayon',
          hours: '{count}o',
          days: '{count}a',
          pinHostKeys: 'I-pin ang host keys sa unang connect',
          streamSsh: 'I-stream ang SSH output sa SSE',
          encryptCredentials: 'I-encrypt ang naka-save na credentials',
          hostAllowlist: 'Magdagdag ng SSH host allowlist'
        },
        database: {
          run: 'Patakbuhin',
          minutesAgo: '{count} min ang nakalipas',
          hoursAgo: '{count} oras ang nakalipas',
          result: '4 na row · 12 ms'
        },
        api: {
          title: 'Issues API',
          list: 'Ilista ang issues',
          create: 'Gumawa ng issue',
          move: 'Ilipat ang issue',
          delete: 'Burahin ang issue',
          send: 'Ipadala',
          sending: 'Ipinapadala…',
          empty: 'Magpadala ng request para makita ang response.',
          body: 'Body',
          response: 'Response',
          issueTitle: 'Magdagdag ng dark mode sa docs'
        },
        docs: {
          title: 'Docs',
          gettingStarted: 'Pagsisimula',
          architecture: 'Arkitektura',
          deploying: 'Pag-deploy ng DevOne',
          runbooks: 'Runbooks',
          changelog: 'Changelog',
          edited: 'Na-edit mo · ngayon lang',
          body: 'Tumatakbo ang DevOne bilang iisang Docker Compose stack. Kopyahin ang halimbawang environment, gumawa ng encryption key at simulan ito.',
          stepKey: 'Itakda ang DEVONE_ENCRYPTION_KEY',
          stepMigrate: 'Patakbuhin ang migrations',
          stepInvite: 'Imbitahan ang team mo'
        },
        drawings: { saved: 'Naka-save · 3 ang nanonood' },
        devops: {
          title: 'Magdagdag ng SSH terminal',
          passed: 'Pumasa',
          running: 'Tumatakbo',
          installed: '812 package ang na-install',
          compiled: 'Na-compile sa loob ng 41s',
          testsPassed: '214 ang pumasa',
          live: 'Live na sa staging.devone.local'
        },
        terminal: {
          savedCredentials: 'naka-save na credentials',
          hostKey: 'Tugma ang host key na SHA256:x9Fq…2kLw sa naka-pin na key',
          connected: 'Nakakonekta sa prod-1 (Ubuntu 24.04)'
        }
      }
    },
    agents: {
      eyebrow: 'Bago sa DevOne 1.4',
      title: 'Mga coding agent, nasa workspace mo.',
      body: 'Pinapatakbo ng DevOne Desktop ang mga coding agent mo katabi ng mga project. Bawat chat ay nagsisimula sa repository ng napiling project.',
      worksWith: 'Gumagana sa',
      chats: {
        title: 'Nasa sidebar ang mga chat',
        body: 'Katabi ng mga page ng project ang mga chat mo, naka-grupo ayon sa project, isang click mula sa board at sa code.'
      },
      remote: {
        title: 'Silipin mula sa phone mo',
        body: 'Nagpapakita ang Remote access ng QR code at password, kaya masusundan mo ang agent kahit malayo ka sa desk.'
      }
    },
    signIn: {
      title: 'Isang sign-in. Nasa pinili mong lugar ang data mo.',
      body: 'Mag-sign in sa browser gamit ang GitHub, GitLab o Google, saka piliin kung saan itatago ng DevOne ang trabaho mo.',
      local: {
        title: 'Itong computer',
        body: 'Database na nasa loob ng app. Walang kailangang i-set up.'
      },
      database: {
        title: 'Sarili mong PostgreSQL',
        body: 'Ituro ang app sa database na pinapatakbo mo, gaya ng sa team mo.'
      },
      server: {
        title: 'Server ng kumpanya mo',
        body: 'Kumonekta sa self-hosted na DevOne na may sariling address at sign-in.'
      },
      reset: 'Nagbago ang isip mo? Nagsisimula ulit ang Reset sa connection window.'
    },
    features: {
      title: 'Lahat ng kailangan ng project, nasa project.',
      body: 'Tama na ang paglipat-lipat sa walong tab. Alam ng bawat tool kung anong project ang bukas mo.',
      board: {
        title: 'Board',
        body: 'Board, list at calendar view na may status, priority at due date.'
      },
      git: {
        title: 'Git',
        body: 'Mga branch, commit at pagbabago mula sa GitHub at GitLab, katabi ng trabaho.'
      },
      database: {
        title: 'Database',
        body: 'Tingnan ang mga table, key at index, at mag-run ng query sa mga database ng project.'
      },
      api: {
        title: 'API client',
        body: 'Magpadala ng request, mag-ipon ng collection at ulitin ang history nang hindi umaalis sa project.'
      },
      docs: {
        title: 'Docs',
        body: 'Isulat ang dokumentasyon katabi mismo ng trabahong inilalarawan nito.'
      },
      drawings: {
        title: 'Drawings',
        body: 'Mag-sketch ng architecture at daloy sa canvas na mabubuksan ng buong team.'
      },
      devops: {
        title: 'Pipelines',
        body: 'Sundan ang CI/CD ng bawat merge request at basahin ang job log sa terminal view.'
      },
      terminal: {
        title: 'SSH terminal',
        body: 'Kumonekta sa mga server mo mula sa browser, may naka-save na credentials kung gusto mo.'
      }
    },
    security: {
      title: 'Nasa server mo ang code mo.',
      body: 'Tumatakbo ang DevOne sa infrastructure na hawak mo. Naka-encrypt ang mga secret at may bakas ang bawat sensitibong aksyon.',
      encrypted: {
        title: 'Naka-encrypt na credentials',
        body: 'Ine-encrypt ang mga provider token at naka-save na SSH secret bago itago.'
      },
      sessions: {
        title: 'HttpOnly na session',
        body: 'Nasa database ang mga browser session at hindi ginagamit ang provider token mo.'
      },
      hostKeys: {
        title: 'Naka-pin na host key',
        body: 'Tinatandaan ng terminal ang key ng bawat server at tinatanggihan kapag nagbago ito.'
      },
      audit: {
        title: 'Audit log',
        body: 'Naitatala ang pagbabago sa settings, sa mga miyembro at ang access sa terminal.'
      }
    },
    download: {
      eyebrow: 'Desktop app',
      title: 'O patakbuhin ito sa sarili mong computer.',
      body: 'Pinapatakbo ng desktop app ang DevOne at ang mga coding agent mo gamit ang built-in na database. I-install at mag-sign in sa browser.',
      version: 'Pinakabagong release',
      allReleases: 'Lahat ng release',
      mac: 'macOS',
      macDetail: 'Apple silicon (.dmg)',
      windows: 'Windows',
      windowsDetail: '64-bit na installer (.exe)',
      debian: 'Debian / Ubuntu',
      debianDetail: '64-bit na package (.deb)',
      redhat: 'Fedora / RHEL',
      redhatDetail: '64-bit na package (.rpm)'
    },
    selfHost: {
      title: 'Apat na hakbang lang.',
      body: 'May kasamang Docker Compose, PostgreSQL at Redis ang DevOne. Magdala ng server na may Docker at hawakan ang sarili mong data.',
      step1: 'Kunin ang code',
      step2: 'Kopyahin ang halimbawang environment',
      step3: 'Magtakda ng password ng database at encryption key',
      step4: 'Patakbuhin ang stack',
      ready: 'Tumatakbo na ang DevOne sa http://localhost:3000',
      note: 'Clerk ang gamit sa sign-in, kaya idagdag muna sa .env ang Clerk issuer, client ID at DEVONE_APP_URL. Ang unang mag-sign in ang magiging administrator.',
      guide: 'Buong gabay sa self-hosting'
    },
    cta: {
      title: 'Iuwi ang buong project.',
      body: 'Mag-sign in gamit ang GitHub o GitLab at buksan ang una mong project.',
      button: 'Magsimula'
    },
    footer: {
      tagline: 'Lahat ng tool. Iisang lugar.',
      github: 'I-star sa GitHub',
      createdBy: 'Ginawa ni',
      contribute: 'Puwede kang mag-ambag sa project'
    }
  }
};
