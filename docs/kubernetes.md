# PokerNight on Kubernetes

A practice plan for the CKA exam, with a real app. The images are ready for a cluster. **The manifests are missing on purpose: writing them is the practice.**

The app was run this way on Kubernetes 1.37, the exam's version: tasks 2 to 12 on a small k3s cluster, with an Ingress and without HTTPS. The rest needs your own servers. During the exam you may open only [kubernetes.io/docs](https://kubernetes.io/docs), [kubernetes.io/blog](https://kubernetes.io/blog/), [helm.sh/docs](https://helm.sh/docs) and [gateway-api.sigs.k8s.io](https://gateway-api.sigs.k8s.io) ([the rules](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed)), so practise with those four and nothing else.

- [What the app needs](#what-the-app-needs)
- [The tasks](#the-tasks)
- [What covers what](#what-covers-what)

## What the app needs

|  | API | Web |
|---|---|---|
| Image | `ghcr.io/idanrodri17/pokernight-api` | `ghcr.io/idanrodri17/pokernight-web` |
| Tag | `sha-` and 7 characters of the commit | the same |
| Argument | `migrate`, `serve`, or none for both | none |
| Port | 8000 | 3000 |
| Is it alive? | `/livez` | `/api/health` |
| Can it work? | `/readyz` (asks the database) | `/api/health` |
| Runs as user | 10001 | 1000 |
| Writes to | `/tmp` and `/app/media` (a cache) | `/app/.next/cache` (a cache) |
| Memory, measured | about 80 MB, also when busy | 55 to 135 MB |
| After a stop signal | finishes requests, up to 25 s | stops within a second |
| Database connections | up to 15 for each copy | none |

- Only the database has data you must not lose. Both apps can run as many copies as you like.
- `/backend` on your domain goes to the API **as it is**, with the prefix. Everything else goes to the web app, `/api` included: that is where logging in happens.
- The API calls PokerVision over HTTPS to read photos, and the mail server if there is one. The web app needs only the API.

### Settings

| API | Value | Secret? |
|---|---|---|
| `ENVIRONMENT` | `production`: checks the secrets, logs in JSON, turns the limits on |  |
| `DATABASE_URL` | `postgresql://user:password@host:5432/database` | yes |
| `API_JWT_SECRET` | 32 characters or more: `openssl rand -hex 32` | yes |
| `CORS_ORIGINS` | `https://your-domain` |  |
| `ROOT_PATH` | `/backend` |  |
| `FORWARDED_ALLOW_IPS` | the addresses your gateway's pods can have (task 10) |  |
| `SMTP_HOST` | optional, for example `smtp.resend.com`: the mail server for forgotten passwords. Without it the login page doesn't offer a new one |  |
| `SMTP_PORT` | `587` if you leave it out. 465 and 2465 are encrypted from the start |  |
| `SMTP_USER` | for Resend: `resend` |  |
| `SMTP_PASSWORD` | for Resend: an API key | yes |
| `MAIL_FROM` | needed with `SMTP_HOST`: the sender, such as `noreply@your-domain` |  |
| `METRICS_PORT` | optional, for example `9000`: Prometheus metrics at `/metrics` on this port |  |

| Web | Value | Secret? |
|---|---|---|
| `API_INTERNAL_URL` | `http://` and the name and port of the API's Service |  |
| `AUTH_SECRET` | 32 characters or more, not the one above | yes |
| `AUTH_URL` | `https://your-domain` |  |
| `AUTH_TRUST_HOST` | `true` |  |

## The tasks

Every task says when it is done. Try it before you open the hints.

### 1. Build the cluster

Use `kubeadm` on the VPS. It is a quarter of the exam, and ready-made clusters hide it.

**Done when** `kubectl get nodes` says `Ready`, and a pod can look up a name:

```sh
kubectl run dnstest --rm -it --restart=Never --image=busybox:1.36 -- nslookup kubernetes.default.svc.cluster.local
```

<details><summary>Hints</summary>

- kubeadm refuses less than 2 CPUs and 2 GB of memory.
- Right after `kubeadm init` the node is `NotReady`. What is still missing?
- With a single server your pods stay `Pending`. Read what `kubectl describe` says about it.
- Choose a network plugin that enforces NetworkPolicy. You need it in task 9.
- Port 6443 runs the whole cluster. Who should be able to reach it?
</details>

### 2. Give a deployer only what it needs

Make a namespace `pokernight`, and a service account `deployer` that can deploy there and nothing else.

**Done when** the answers are yes, no, no:

```sh
who=system:serviceaccount:pokernight:deployer
kubectl auth can-i create deployments -n pokernight --as=$who
kubectl auth can-i create deployments -n default --as=$who
kubectl auth can-i delete nodes --as=$who
```

### 3. Settings and secrets

Turn the two tables above into ConfigMaps and Secrets.

**Done when** no password is in a file you would commit.

<details><summary>Hints</summary>

- Read a Secret back with `kubectl get secret -o yaml`. Is it encrypted?
- Images on GHCR start out private. Make them public, or give the cluster a way to log in.
</details>

### 4. A database that survives

Run one Postgres 16 with a StatefulSet and its own volume.

**Done when** you delete the pod and your data is still there. Then delete the claim too: what happened to the volume? Make it survive that as well.

<details><summary>Hints</summary>

- A new kubeadm cluster has no StorageClass, so the claim stays `Pending`. Make the first volume by hand, then install something that makes them for you, and compare.
- Postgres refuses to start in a folder that isn't empty, and some disks come with a `lost+found`. Look at its `PGDATA` setting.
</details>

### 5. Migrations, then the API

A Job runs `migrate`. A Deployment runs two copies of `serve`. Lock them down: not root, no extra privileges, and a disk they can't write to.

**Done when** the Job is `Complete`, both copies are `Ready`, and this fails:

```sh
kubectl exec -n pokernight deploy/api -- touch /app/x
```

<details><summary>Hints</summary>

- The Job may start before the database does. Should it give up?
- The API still needs the folders in the table above. Which kind of volume lives only as long as the pod?
- If the API stops at once, its log says why. It refuses weak secrets.
</details>

### 6. Health checks

Use `/livez` and `/readyz`, each for the right probe.

**Done when** you scale Postgres to zero and the API pods show `0/1`, but `RESTARTS` stays 0. Scale it back up, and they recover without your help.

What would happen with the two probes swapped?

### 7. The web app and Services

Run two copies of the web app, and give each of the three a Service.

**Done when** this answers `"database":"connected"`, and `kubectl get endpointslices` lists two addresses for the API:

```sh
kubectl exec -n pokernight deploy/web -- wget -qO- http://api:8000/readyz
```

<details><summary>Hints</summary>

- No addresses? Compare the Service's selector with the pods' labels.
- The database has one copy. Does its Service need an address of its own?
</details>

### 8. Open the door

Two routes on your domain, with HTTPS. Use the Gateway API first, then do it again with an Ingress. For both, pick a controller that is alive: [Ingress NGINX was retired in March 2026](https://www.kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/).

**Done when** you can sign up at `https://your-domain` and log a hand.

<details><summary>Hints</summary>

- On a plain VPS, a `LoadBalancer` Service waits forever for an address. Who gives it one in the cloud? Compare your options: a NodePort, the host's network, or MetalLB.
- cert-manager is the usual way to get certificates. It is also a good first look at custom resources and operators: `kubectl get crd` before and after.
- Logging in fails but the page loads? Check where `/api` goes.
</details>

### 9. Who may talk to whom

Close everything in the namespace. Then open only what the app needs, one connection at a time.

**Done when** the app still works, photos included, and this fails:

```sh
kubectl exec -n pokernight deploy/web -- nc -zvw3 postgres 5432
```

<details><summary>Hints</summary>

- Draw the arrows first: who starts each connection?
- The first thing to break when you close outgoing traffic isn't the app. It's looking up names.
</details>

### 10. See the visitor's real address

The API allows 30 sign-ups an hour from one address. In a cluster everyone can seem to come from the same one. The API then notices, limits nobody, and logs `Can't see visitors' own addresses`.

**Done when** someone signs up from the internet after a restart and that line does not appear. Can you draw the packet's way, and say who changed its address?

<details><summary>Hints</summary>

- The gateway tells the API who is asking. The API believes only the addresses in `FORWARDED_ALLOW_IPS`. Which addresses do your gateway's pods get?
- The address may already be lost before the gateway. Look for "source IP" in the Service documentation.
</details>

### 11. Grow under load

Set requests and limits from the table above, then let the API grow with the CPU it uses.

**Done when** copies are added under load and removed afterwards. Many logins at once are good load, because hashing a password is slow on purpose.

<details><summary>Hints</summary>

- No numbers in `kubectl top`? Something has to collect them. On a new kubeadm cluster it first complains about certificates.
- A percentage of what? Without a CPU request there is nothing to compare with.
- Postgres takes 100 connections. How many copies of the API is that?
</details>

### 12. Release without anyone noticing

Keep this running while you change the image:

```sh
while true; do curl -so /dev/null -w '%{http_code}\n' https://your-domain/backend/readyz; sleep 0.05; done | grep -v 200
```

**Done when** it prints nothing during the change. Then release a tag that doesn't exist: the site keeps working, and one command takes you back.

<details><summary>Hints</summary>

- When this was tried, a plain update failed 248 of 5,709 requests. After one change to the pod it failed none of 5,714.
- When a pod stops, two things happen at the same moment: it gets the stop signal, and it is taken out of the Service. Which should be first? Look at container lifecycle hooks.
- The API uses up to 25 seconds to finish. How long does Kubernetes wait?
</details>

### 13. Choose where things run

Add a second node: another small VPS, or a virtual machine at home.

**Done when** Postgres runs only on the node you labelled for it, the API's two copies are never on the same node, and you can `kubectl drain` one node while the site keeps answering.

<details><summary>Hints</summary>

- Three tools for three jobs: node affinity, topology spread, and a PodDisruptionBudget.
- If memory runs out, what should go first: the web app or the database? There is a setting for that too.
</details>

### 14. Package it

Turn your files into a Kustomize base with two overlays: staging with one copy of everything, production with the real numbers. Install something other people packaged, such as monitoring, with Helm.

**Done when** `kubectl diff -k overlays/production` prints nothing.

### 15. Keep it alive

- Back up the database every night with a CronJob. Then restore a backup into an empty database, because until you do you don't know that it works.
- Take a snapshot of etcd and restore it. Practise on a virtual machine first.
- Upgrade the cluster by one minor version with kubeadm.
- Collect the API's metrics from `METRICS_PORT`, and check that they can't be reached from the internet.

### 16. Break it

Troubleshooting is almost a third of the exam, and the only way to learn it is to have broken things. Do one of these, or ask a friend to, and give yourself seven minutes to find and fix it.

1. The API uses an image tag that doesn't exist.
2. A typo in a Service's selector.
3. A Service sends traffic to the wrong port.
4. The password in the Secret isn't the database's.
5. A readiness probe asks the wrong port.
6. A container asks for 64 GB of memory. Another may use only 20 MB.
7. A NetworkPolicy blocks DNS.
8. A claim asks for a StorageClass that doesn't exist.
9. `systemctl stop kubelet` on a node.
10. A typo in `/etc/kubernetes/manifests/kube-scheduler.yaml`.
11. CoreDNS scaled to zero.
12. A node's disk is full.

## What covers what

From the [official exam page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/):

| Exam area | Weight | Tasks |
|---|---|---|
| Troubleshooting | 30% | 16, and every time a task above doesn't work |
| Cluster architecture, installation and configuration | 25% | 1, 2, 8 (custom resources, operators), 14, 15 |
| Services and networking | 20% | 7, 8, 9, 10 |
| Workloads and scheduling | 15% | 3, 5, 6, 11, 12, 13 |
| Storage | 10% | 4 |

One small server can't teach you a control plane with several nodes. Practise that one with virtual machines.
