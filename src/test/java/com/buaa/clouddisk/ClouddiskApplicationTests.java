package com.buaa.clouddisk;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.*;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;

@SpringBootTest(properties="spring.datasource.url=jdbc:h2:mem:tests;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class ClouddiskApplicationTests {
    @Autowired MockMvc mvc;

    MockHttpSession account(String name) throws Exception {
        String credentials = String.format("{\"username\":\"%s\",\"password\":\"Test-Password-91\"}", name);
        mvc.perform(post("/api/user/register").contentType(APPLICATION_JSON).content(credentials))
                .andExpect(jsonPath("$.code").value(200));
        MockHttpSession session = new MockHttpSession();
        mvc.perform(get("/api/user/captcha").session(session)).andExpect(status().isOk());
        String body = credentials.substring(0, credentials.length()-1) + ",\"captcha\":\"" + session.getAttribute("CAPTCHA_CODE") + "\"}";
        mvc.perform(post("/api/user/login").session(session).contentType(APPLICATION_JSON).content(body))
                .andExpect(jsonPath("$.code").value(200));
        return session;
    }

    @Test void fileLifecycle() throws Exception {
        mvc.perform(get("/api/files")).andExpect(status().isUnauthorized());
        var a = account("tester1");
        var b = account("tester2");
        String id = mvc.perform(multipart("/api/files").file(new MockMultipartFile("file","hello.txt","text/plain","hello".getBytes())).session(a))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString().replace("\"","");
        String file = "/api/files/" + id;
        mvc.perform(get(file).session(a)).andExpect(content().string("hello"));
        mvc.perform(get(file).session(b)).andExpect(status().isNotFound());
        mvc.perform(delete(file).session(a)).andExpect(status().isNotFound());
        for (String action : new String[]{"star","rename","trash","restore","trash"}) {
            String edit = String.format("{\"action\":\"%s\",\"name\":\"renamed.txt\"}",action);
            mvc.perform(patch(file).session(b).contentType(APPLICATION_JSON).content(edit)).andExpect(status().isNotFound());
            mvc.perform(patch(file).session(a).contentType(APPLICATION_JSON).content(edit)).andExpect(status().isOk());
        }
        mvc.perform(get(file).session(a)).andExpect(status().isNotFound());
        mvc.perform(get("/api/files").session(a)).andExpect(jsonPath("$.used").value(5))
           .andExpect(jsonPath("$.files[0].name").value("renamed.txt")).andExpect(jsonPath("$.files[0].starred").value(true));
        mvc.perform(delete(file).session(b)).andExpect(status().isNotFound());
        mvc.perform(delete(file).session(a)).andExpect(status().isOk());
        mvc.perform(get("/api/files").session(a)).andExpect(jsonPath("$.used").value(0));
    }
}
