# Frontend pages and layouts

File-based routes in `app/pages`. Layouts: `public` (marketing and public collection pages), `auth` (login/signup), `dashboard-root` (dashboard and profile), `app-layout` (inside a workspace or collection). Pages marked 🔒 use the `auth` middleware, which sends signed-out users to `/login`.

```mermaid
flowchart LR
  subgraph Public["layout: public"]
    home["/"]
    docs["/docs"]
    docsApi["/docs/api"]
    identifiers["/identifiers"]
    feedback["/feedback"]
    view["/view"]
    viewId["/view/:identifier"]
    org["/org/:slug"]
  end

  subgraph Bare["no layout, for other websites to frame"]
    embed["/embed/:identifier"]
  end

  subgraph Auth["layout: auth"]
    login["/login"]
    signup["/signup"]
    forgot["/forgot-password"]
  end

  subgraph Dash["layout: dashboard-root 🔒"]
    dashboard["/dashboard"]
    profile["/profile"]
  end

  subgraph App["layout: app-layout 🔒"]
    inbox["/inbox"]
    subgraph WS["/workspaces/:workspaceid"]
      wsHome["index: collections"]
      wsTeam["team"]
      wsSettings["settings"]
      wsMove["settings/move-requests"]
      wsHidden["settings/hidden-collections"]
      wsAgents["settings/agents"]
      wsActivity["settings/activity"]
    end
    subgraph COL["/collections/:collectionid"]
      cHome["index: overview"]
      cRes["resources"]
      cResNew["resources/new"]
      cResLinks["resources/links"]
      cResOne["resources/:resourceid"]
      cResEdit["resources/:resourceid/edit"]
      cRel["relations"]
      cCreators["creators"]
      cChangelog["changelog"]
      cActivity["activity"]
      cPublish["publish"]
      cSettings["settings"]
      cTeam["settings/access"]
    end
  end

  home --> login --> dashboard
  signup --> login
  dashboard --> wsHome
  wsHome --> cHome
  cHome --> cRes --> cResOne --> cResEdit
  cRes --> cResNew
  cRes --> cResLinks
  cHome --> cRel
  cHome --> cPublish -->|"after publish"| viewId
  view --> viewId
  org --> viewId
  wsSettings --> wsMove
  wsSettings --> wsHidden
  wsSettings --> wsAgents
  wsSettings --> wsActivity
  cSettings --> cTeam
```

## Client state

```mermaid
flowchart TD
  subgraph Pinia
    ws["workspace store<br/>workspaces list, current workspace"]
    col["collection store<br/>current collection + draft version"]
    res["resource store"]
    link["link store"]
  end
  perms["useWorkspacePermission / useCollectionPermission<br/>→ GET .../permissions"] --> UIgate["Show or hide edit, publish,<br/>team and settings controls"]
  ws & col & res & link --> Pages["Pages under app-layout"]
  UIgate --> Pages
  Session["useUserSession()<br/>(nuxt-auth-utils)"] --> Pages
```
