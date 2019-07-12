import React from 'react'
import Layout from '../../components/layout';

import { longforms } from "../../data/longforms";
import Template from "./../../templates/longform";

const CharoPage = () => {
  console.log(longforms);
  return(
  <Layout>
      <Template
        title={longforms[2].post.title}
        coverUrl={longforms[2].post.coverUrl}
        type={longforms[2].post.type}
        timeline={longforms[2].post.timeline}
        challenge={longforms[2].post.challenge}
        solution={longforms[2].post.solution}
        awards={longforms[2].post.awards}
        links={longforms[2].post.links}
        body={longforms[2].post.body}
      />
  </Layout>
  )
}

export default CharoPage
