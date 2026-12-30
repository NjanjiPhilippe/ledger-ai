package com.np3.ledgerai.infrastructure.security;

import com.np3.ledgerai.RepositoryRoot;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Keeps the Keycloak realm shipped for local development consistent with what the code expects:
 * every role checked by @PreAuthorize exists, the frontend uses PKCE, and docker-compose mounts a real file.
 */
class KeycloakRealmFileTest {

    private static final Path ROOT = RepositoryRoot.path();
    private static final Path REALM_FILE = ROOT.resolve("keycloak/ledgerai-realm.json");
    private static JsonNode realm;

    @BeforeAll
    static void loadRealm() throws Exception {
        realm = JsonMapper.builder().build().readTree(Files.readString(REALM_FILE));
    }

    @Test
    void dockerComposeMountsARealmFileThatExists() throws Exception {
        String compose = Files.readString(ROOT.resolve("docker-compose.yml"));
        Matcher matcher = Pattern.compile("\\./(\\S+\\.json):/opt/keycloak/data/import/").matcher(compose);

        assertThat(matcher.find()).as("compose mounts a realm file").isTrue();
        assertThat(ROOT.resolve(matcher.group(1))).exists();
    }

    @Test
    void definesEveryRoleTheApplicationChecks() {
        assertThat(names(realm.get("roles").get("realm"), "name")).contains("viewer", "accountant", "admin");
    }

    @Test
    void frontendClientUsesAuthorizationCodeWithPkceAndNoPasswordGrant() {
        JsonNode frontend = client("ledgerai-frontend");

        assertThat(frontend.get("publicClient").asBoolean()).isTrue();
        assertThat(frontend.get("standardFlowEnabled").asBoolean()).isTrue();
        assertThat(frontend.get("directAccessGrantsEnabled").asBoolean()).isFalse();
        assertThat(frontend.get("attributes").get("pkce.code.challenge.method").asString()).isEqualTo("S256");
    }

    @Test
    void frontendClientMayReturnToItsOwnPagesAfterLogout() {
        // "+" means: the valid redirect URIs. Without it Keycloak refuses the post_logout_redirect_uri of the frontend.
        assertThat(client("ledgerai-frontend").get("attributes").get("post.logout.redirect.uris").asString())
                .isEqualTo("+");
    }

    @Test
    void noClientForcesTheUnstyledBaseLoginTheme() {
        // "base" is only the parent of the real themes: forced on a client it gives a login page with no style at all.
        for (JsonNode client : realm.get("clients")) {
            JsonNode theme = client.get("attributes").get("login_theme");
            assertThat(theme == null ? "" : theme.asString())
                    .as("login theme of client " + client.get("clientId").asString())
                    .isNotEqualTo("base");
        }
    }

    @Test
    void loginPageIsBrandedAndOfferedInEnglishAndFrench() {
        assertThat(realm.get("displayName").asString()).isEqualTo("LedgerAI");
        assertThat(realm.get("internationalizationEnabled").asBoolean()).isTrue();
        assertThat(names(realm.get("supportedLocales"))).containsExactly("en", "fr");
        assertThat(realm.get("defaultLocale").asString()).isEqualTo("en");
    }

    @Test
    void realmUsesTheCustomLoginThemeThatComposeMounts() throws Exception {
        String theme = realm.get("loginTheme").asString();
        String compose = Files.readString(ROOT.resolve("docker-compose.yml"));
        Matcher matcher = Pattern.compile("\\./(keycloak/themes/\\S+):/opt/keycloak/themes/(\\S+)").matcher(compose);

        assertThat(matcher.find()).as("compose mounts a theme folder").isTrue();
        assertThat(matcher.group(2)).as("mounted under the name the realm asks for").isEqualTo(theme);
        assertThat(ROOT.resolve(matcher.group(1)).resolve("login/theme.properties")).exists();
        assertThat(ROOT.resolve(matcher.group(1)).resolve("login/resources/css/login.css")).exists();
    }

    @Test
    void localUsersCoverEachRole() {
        assertThat(names(realm.get("users"), "username")).containsExactlyInAnyOrder("viewer", "accountant", "admin", "admin-b");
    }

    @Test
    void everyLocalUserBelongsToOneCompanyAndThereAreTwoCompanies() {
        List<String> companies = new ArrayList<>();
        for (JsonNode user : realm.get("users")) {
            List<String> tenants = names(user.get("attributes").get("tenant_id"));
            assertThat(tenants).as("companies of " + user.get("username").asString()).hasSize(1);
            companies.add(UUID.fromString(tenants.getFirst()).toString());
        }
        assertThat(Set.copyOf(companies)).hasSize(2);
    }

    @Test
    void theFirstThreeUsersShareTheFormerSingleTenantAndAdminBIsElsewhere() {
        // 03ab4406-... is the tenant every ledger row carried before there were companies.
        String formerTenant = "03ab4406-123e-4491-ae06-5a93a7724555";

        assertThat(List.of(companyOf("viewer"), companyOf("accountant"), companyOf("admin"))).containsOnly(formerTenant);
        assertThat(companyOf("admin-b")).isNotEqualTo(formerTenant);
    }

    @Test
    void usersCannotEditTheirOwnCompany() {
        // The API trusts the tenant_id claim: a user able to edit it could open another company's books.
        assertThat(names(tenantAttribute().get("permissions").get("edit"))).containsExactly("admin");
    }

    @Test
    void theCompanyOfAUserMustBeAUuidButMayBeMissing() {
        String pattern = tenantAttribute().get("validations").get("pattern").get("pattern").asString();

        assertThat("03ab4406-123e-4491-ae06-5a93a7724555").matches(pattern);
        assertThat("acme").doesNotMatch(pattern);
        // Java reads this one as a UUID, so the API alone would accept it.
        assertThat("1-1-1-1-1").doesNotMatch(pattern);
        assertThat(tenantAttribute().has("required")).as("a user may have no company").isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"ledgerai-frontend", "ledgerai-dev"})
    void theClientPutsTheCompanyInTheAccessToken(String clientId) {
        JsonNode config = tenantMapperOf(client(clientId)).get("config");

        assertThat(config.get("user.attribute").asString()).isEqualTo("tenant_id");
        assertThat(config.get("claim.name").asString()).isEqualTo("tenant_id");
        assertThat(config.get("access.token.claim").asString()).isEqualTo("true");
        assertThat(config.get("jsonType.label").asString()).isEqualTo("String");
    }

    private static JsonNode tenantAttribute() {
        JsonNode profile = JsonMapper.builder().build().readTree(realm.get("components")
                .get("org.keycloak.userprofile.UserProfileProvider").get(0)
                .get("config").get("kc.user.profile.config").get(0).asString());
        for (JsonNode attribute : profile.get("attributes")) {
            if ("tenant_id".equals(attribute.get("name").asString())) {
                return attribute;
            }
        }
        throw new AssertionError("tenant_id is not declared in the user profile, so nothing protects it");
    }

    private static String companyOf(String username) {
        for (JsonNode user : realm.get("users")) {
            if (username.equals(user.get("username").asString())) {
                return user.get("attributes").get("tenant_id").get(0).asString();
            }
        }
        throw new AssertionError("user not found: " + username);
    }

    /** The client's own mapper, or the one of a scope it always gets. */
    private static JsonNode tenantMapperOf(JsonNode client) {
        List<JsonNode> holders = new ArrayList<>(List.of(client));
        List<String> defaultScopes = names(client.get("defaultClientScopes"));
        realm.get("clientScopes").forEach(scope -> {
            if (defaultScopes.contains(scope.get("name").asString())) {
                holders.add(scope);
            }
        });
        for (JsonNode holder : holders) {
            for (JsonNode mapper : holder.path("protocolMappers")) {
                if ("tenant_id".equals(mapper.path("config").path("claim.name").asString(""))) {
                    return mapper;
                }
            }
        }
        throw new AssertionError("no tenant_id mapper reaches client " + client.get("clientId").asString());
    }

    private static JsonNode client(String clientId) {
        for (JsonNode client : realm.get("clients")) {
            if (clientId.equals(client.get("clientId").asString())) {
                return client;
            }
        }
        throw new AssertionError("client not found: " + clientId);
    }

    private static List<String> names(JsonNode strings) {
        List<String> values = new ArrayList<>();
        strings.forEach(node -> values.add(node.asString()));
        return values;
    }

    private static List<String> names(JsonNode array, String field) {
        List<String> values = new ArrayList<>();
        array.forEach(node -> values.add(node.get(field).asString()));
        return values;
    }
}
